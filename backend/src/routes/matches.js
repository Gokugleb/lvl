import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { oneOf, parseId, reqDate } from '../utils/validate.js';
import { validateSets } from '../utils/matchResult.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();
const admin = [authenticate, requireRole('admin')];

const SELECT_MATCH = `
  SELECT m.id, m.season_id, m.scheduled_at, m.status,
         m.home_team_id, ht.name AS home_team,
         m.away_team_id, aw.name AS away_team,
         m.venue_id, v.name AS venue,
         COALESCE(
           json_agg(json_build_object('set', s.set_number, 'home', s.home_points, 'away', s.away_points)
                    ORDER BY s.set_number) FILTER (WHERE s.match_id IS NOT NULL),
           '[]'
         ) AS sets
    FROM matches m
    JOIN teams ht ON ht.id = m.home_team_id
    JOIN teams aw ON aw.id = m.away_team_id
    LEFT JOIN venues v ON v.id = m.venue_id
    LEFT JOIN match_sets s ON s.match_id = m.id`;
const GROUP_MATCH = 'GROUP BY m.id, ht.name, aw.name, v.name';

async function loadMatch(id) {
  const { rows } = await query(`${SELECT_MATCH} WHERE m.id = $1 ${GROUP_MATCH}`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Матч не найден');
  return rows[0];
}

// GET /api/matches?seasonId=&teamId=&status=&from=&to=
router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replace('?', `$${params.length}`));
  };
  if (req.query.seasonId) add('m.season_id = ?', parseId(req.query.seasonId, 'seasonId'));
  if (req.query.teamId) {
    const t = parseId(req.query.teamId, 'teamId');
    params.push(t);
    where.push(`(m.home_team_id = $${params.length} OR m.away_team_id = $${params.length})`);
  }
  if (req.query.status) {
    add('m.status = ?', oneOf(req.query.status, ['scheduled', 'finished', 'cancelled'], 'status'));
  }
  if (req.query.from) add('m.scheduled_at >= ?', reqDate(req.query.from, 'from'));
  if (req.query.to) add('m.scheduled_at <= ?', reqDate(req.query.to, 'to'));

  const sql = `${SELECT_MATCH} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ${GROUP_MATCH} ORDER BY m.scheduled_at`;
  const { rows } = await query(sql, params);
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json(await loadMatch(parseId(req.params.id)));
}));

// POST /api/matches — создать матч (обе команды должны быть одобрены в сезоне)
router.post('/', admin, asyncHandler(async (req, res) => {
  const seasonId = parseId(req.body?.seasonId, 'seasonId');
  const homeId = parseId(req.body?.homeTeamId, 'homeTeamId');
  const awayId = parseId(req.body?.awayTeamId, 'awayTeamId');
  const venueId = req.body?.venueId ? parseId(req.body.venueId, 'venueId') : null;
  const scheduledAt = reqDate(req.body?.scheduledAt, 'scheduledAt');
  if (homeId === awayId) throw new HttpError(400, 'Команда не может играть сама с собой');

  const ok = await query(
    `SELECT COUNT(*)::int AS n FROM season_teams
      WHERE season_id = $1 AND status = 'approved' AND team_id IN ($2, $3)`,
    [seasonId, homeId, awayId]
  );
  if (ok.rows[0].n !== 2) {
    throw new HttpError(400, 'Обе команды должны быть одобрены для участия в этом сезоне');
  }
  const { rows } = await query(
    `INSERT INTO matches (season_id, home_team_id, away_team_id, venue_id, scheduled_at)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [seasonId, homeId, awayId, venueId, scheduledAt]
  );
  res.status(201).json(await loadMatch(rows[0].id));
}));

// PUT /api/matches/:id — перенос, зал, отмена
router.put('/:id', admin, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const current = await loadMatch(id);
  const scheduledAt = req.body?.scheduledAt ? reqDate(req.body.scheduledAt, 'scheduledAt') : current.scheduled_at;
  const venueId = 'venueId' in (req.body ?? {})
    ? (req.body.venueId ? parseId(req.body.venueId, 'venueId') : null)
    : current.venue_id;
  const status = req.body?.status
    ? oneOf(req.body.status, ['scheduled', 'cancelled'], 'status')
    : current.status;

  await withTransaction(async (db) => {
    // Если матч снимается со статуса «finished», результат сбрасывается.
    if (current.status === 'finished' && status !== 'finished') {
      await db.query('DELETE FROM match_sets WHERE match_id = $1', [id]);
    }
    await db.query(
      'UPDATE matches SET scheduled_at = $1, venue_id = $2, status = $3 WHERE id = $4',
      [scheduledAt, venueId, status, id]
    );
  });
  res.json(await loadMatch(id));
}));

// PUT /api/matches/:id/result — { "sets": [ {"home":25,"away":20}, ... ] }
router.put('/:id/result', admin, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const current = await loadMatch(id);
  if (current.status === 'cancelled') throw new HttpError(400, 'Матч отменён');
  const sets = validateSets(req.body?.sets);

  await withTransaction(async (db) => {
    await db.query('DELETE FROM match_sets WHERE match_id = $1', [id]);
    for (const s of sets) {
      await db.query(
        'INSERT INTO match_sets (match_id, set_number, home_points, away_points) VALUES ($1, $2, $3, $4)',
        [id, s.setNumber, s.home, s.away]
      );
    }
    await db.query("UPDATE matches SET status = 'finished' WHERE id = $1", [id]);
  });
  res.json(await loadMatch(id));
}));

// DELETE /api/matches/:id/result — сбросить результат
router.delete('/:id/result', admin, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  await loadMatch(id);
  await withTransaction(async (db) => {
    await db.query('DELETE FROM match_sets WHERE match_id = $1', [id]);
    await db.query("UPDATE matches SET status = 'scheduled' WHERE id = $1 AND status = 'finished'", [id]);
  });
  res.json(await loadMatch(id));
}));

router.delete('/:id', admin, asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM matches WHERE id = $1', [parseId(req.params.id)]);
  if (!rowCount) throw new HttpError(404, 'Матч не найден');
  res.status(204).end();
}));

export default router;
