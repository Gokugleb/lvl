import { Router } from 'express';
import { query } from '../db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { oneOf, parseId, reqDate, reqString } from '../utils/validate.js';
import { canManageTeam } from '../utils/permissions.js';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const admin = [authenticate, requireRole('admin')];
const STATUSES = ['planned', 'active', 'finished'];

function readSeason(body) {
  const name = reqString(body?.name, 'название', { max: 100 });
  const startDate = reqDate(body?.startDate, 'startDate');
  const endDate = reqDate(body?.endDate, 'endDate');
  if (new Date(endDate) <= new Date(startDate)) {
    throw new HttpError(400, 'Дата окончания должна быть позже даты начала');
  }
  const status = body?.status ? oneOf(body.status, STATUSES, 'status') : 'planned';
  return { name, startDate, endDate, status };
}

router.get('/', asyncHandler(async (_req, res) => {
  const { rows } = await query('SELECT * FROM seasons ORDER BY start_date DESC');
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM seasons WHERE id = $1', [parseId(req.params.id)]);
  if (!rows[0]) throw new HttpError(404, 'Сезон не найден');
  res.json(rows[0]);
}));

router.post('/', admin, asyncHandler(async (req, res) => {
  const s = readSeason(req.body);
  const { rows } = await query(
    `INSERT INTO seasons (name, start_date, end_date, status)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [s.name, s.startDate, s.endDate, s.status]
  );
  res.status(201).json(rows[0]);
}));

router.put('/:id', admin, asyncHandler(async (req, res) => {
  const s = readSeason(req.body);
  const { rows } = await query(
    `UPDATE seasons SET name = $1, start_date = $2, end_date = $3, status = $4
      WHERE id = $5 RETURNING *`,
    [s.name, s.startDate, s.endDate, s.status, parseId(req.params.id)]
  );
  if (!rows[0]) throw new HttpError(404, 'Сезон не найден');
  res.json(rows[0]);
}));

router.delete('/:id', admin, asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM seasons WHERE id = $1', [parseId(req.params.id)]);
  if (!rowCount) throw new HttpError(404, 'Сезон не найден');
  res.status(204).end();
}));

// GET /api/seasons/:id/standings — турнирная таблица (одобренные команды)
router.get('/:id/standings', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const { rows } = await query(
    `SELECT t.id AS team_id, t.name,
            COALESCE(s.played, 0)::int    AS played,
            COALESCE(s.wins, 0)::int      AS wins,
            COALESCE(s.losses, 0)::int    AS losses,
            COALESCE(s.sets_won, 0)::int  AS sets_won,
            COALESCE(s.sets_lost, 0)::int AS sets_lost,
            COALESCE(s.points, 0)::int    AS points
       FROM season_teams st
       JOIN teams t ON t.id = st.team_id
       LEFT JOIN standings s ON s.season_id = st.season_id AND s.team_id = st.team_id
      WHERE st.season_id = $1 AND st.status = 'approved'
      ORDER BY points DESC,
               (COALESCE(s.sets_won, 0) - COALESCE(s.sets_lost, 0)) DESC,
               wins DESC, t.name`,
    [id]
  );
  res.json(rows.map((r, i) => ({ place: i + 1, ...r })));
}));

// GET /api/seasons/:id/teams — участники (админ видит все заявки)
router.get('/:id/teams', optionalAuth, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const isAdmin = req.user?.role === 'admin';
  const { rows } = await query(
    `SELECT t.id AS team_id, t.name, st.status
       FROM season_teams st JOIN teams t ON t.id = st.team_id
      WHERE st.season_id = $1 ${isAdmin ? '' : "AND st.status = 'approved'"}
      ORDER BY t.name`,
    [id]
  );
  res.json(rows);
}));

// POST /api/seasons/:id/teams — капитан подаёт заявку
router.post('/:id/teams', authenticate, asyncHandler(async (req, res) => {
  const seasonId = parseId(req.params.id);
  const teamId = parseId(req.body?.teamId, 'teamId');
  if (!(await canManageTeam(req.user, teamId))) {
    throw new HttpError(403, 'Подать заявку может только капитан команды');
  }
  const season = await query('SELECT status FROM seasons WHERE id = $1', [seasonId]);
  if (!season.rows[0]) throw new HttpError(404, 'Сезон не найден');
  if (season.rows[0].status === 'finished') {
    throw new HttpError(400, 'Сезон уже завершён');
  }
  try {
    const { rows } = await query(
      'INSERT INTO season_teams (season_id, team_id) VALUES ($1, $2) RETURNING *',
      [seasonId, teamId]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Заявка уже подана');
    if (err.code === '23503') throw new HttpError(404, 'Команда не найдена');
    throw err;
  }
}));

// PATCH /api/seasons/:id/teams/:teamId — админ одобряет или отклоняет заявку
router.patch('/:id/teams/:teamId', admin, asyncHandler(async (req, res) => {
  const status = oneOf(req.body?.status, ['pending', 'approved', 'rejected'], 'status');
  const { rows } = await query(
    `UPDATE season_teams SET status = $1 WHERE season_id = $2 AND team_id = $3 RETURNING *`,
    [status, parseId(req.params.id), parseId(req.params.teamId, 'teamId')]
  );
  if (!rows[0]) throw new HttpError(404, 'Заявка не найдена');
  res.json(rows[0]);
}));

export default router;
