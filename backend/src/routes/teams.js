import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { oneOf, parseId, reqString } from '../utils/validate.js';
import { canManageTeam } from '../utils/permissions.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
const POSITIONS = ['setter', 'outside', 'middle', 'opposite', 'libero'];

async function assertManager(req, teamId) {
  if (!(await canManageTeam(req.user, teamId))) {
    throw new HttpError(403, 'Только капитан или администратор может это делать');
  }
}

// GET /api/teams — список команд
router.get('/', asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT t.id, t.name, t.captain_id, u.full_name AS captain,
            COUNT(tm.user_id)::int AS members_count
       FROM teams t
       JOIN users u ON u.id = t.captain_id
       LEFT JOIN team_members tm ON tm.team_id = t.id
      GROUP BY t.id, u.full_name
      ORDER BY t.name`
  );
  res.json(rows);
}));

// GET /api/teams/:id — команда с составом
router.get('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const team = await query(
    `SELECT t.id, t.name, t.captain_id, u.full_name AS captain, t.created_at
       FROM teams t JOIN users u ON u.id = t.captain_id WHERE t.id = $1`,
    [id]
  );
  if (!team.rows[0]) throw new HttpError(404, 'Команда не найдена');
  const members = await query(
    `SELECT u.id AS user_id, u.full_name, tm.jersey_number, tm.position, tm.joined_at
       FROM team_members tm JOIN users u ON u.id = tm.user_id
      WHERE tm.team_id = $1
      ORDER BY tm.jersey_number NULLS LAST, u.full_name`,
    [id]
  );
  res.json({ ...team.rows[0], members: members.rows });
}));

// POST /api/teams — создать команду (создатель становится капитаном и игроком)
router.post('/', authenticate, asyncHandler(async (req, res) => {
  const name = reqString(req.body?.name, 'название', { min: 2, max: 100 });
  const team = await withTransaction(async (db) => {
    const existing = await db.query('SELECT 1 FROM teams WHERE captain_id = $1', [req.user.id]);
    if (existing.rowCount) throw new HttpError(409, 'Вы уже являетесь капитаном команды');
    const created = await db.query(
      'INSERT INTO teams (name, captain_id) VALUES ($1, $2) RETURNING *',
      [name, req.user.id]
    );
    await db.query('INSERT INTO team_members (team_id, user_id) VALUES ($1, $2)', [
      created.rows[0].id,
      req.user.id,
    ]);
    return created.rows[0];
  });
  res.status(201).json(team);
}));

// PUT /api/teams/:id — переименовать
router.put('/:id', authenticate, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  await assertManager(req, id);
  const name = reqString(req.body?.name, 'название', { min: 2, max: 100 });
  const { rows } = await query('UPDATE teams SET name = $1 WHERE id = $2 RETURNING *', [name, id]);
  if (!rows[0]) throw new HttpError(404, 'Команда не найдена');
  res.json(rows[0]);
}));

// DELETE /api/teams/:id
router.delete('/:id', authenticate, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  await assertManager(req, id);
  const { rowCount } = await query('DELETE FROM teams WHERE id = $1', [id]);
  if (!rowCount) throw new HttpError(404, 'Команда не найдена');
  res.status(204).end();
}));

// POST /api/teams/:id/members — добавить игрока по email
router.post('/:id/members', authenticate, asyncHandler(async (req, res) => {
  const teamId = parseId(req.params.id);
  await assertManager(req, teamId);
  const email = reqString(req.body?.email, 'email', { max: 255 }).toLowerCase();
  const jersey = req.body?.jerseyNumber ?? null;
  const position = req.body?.position ?? null;
  if (jersey !== null && (!Number.isInteger(jersey) || jersey < 1 || jersey > 99)) {
    throw new HttpError(400, 'Номер должен быть от 1 до 99');
  }
  if (position !== null) oneOf(position, POSITIONS, 'position');

  const user = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (!user.rows[0]) throw new HttpError(404, 'Пользователь с таким email не найден');

  try {
    const { rows } = await query(
      `INSERT INTO team_members (team_id, user_id, jersey_number, position)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [teamId, user.rows[0].id, jersey, position]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      throw new HttpError(409, 'Игрок уже в команде или номер занят');
    }
    throw err;
  }
}));

// PATCH /api/teams/:id/members/:userId — номер и амплуа
router.patch('/:id/members/:userId', authenticate, asyncHandler(async (req, res) => {
  const teamId = parseId(req.params.id);
  const userId = parseId(req.params.userId, 'userId');
  await assertManager(req, teamId);
  const jersey = req.body?.jerseyNumber ?? null;
  const position = req.body?.position ?? null;
  if (jersey !== null && (!Number.isInteger(jersey) || jersey < 1 || jersey > 99)) {
    throw new HttpError(400, 'Номер должен быть от 1 до 99');
  }
  if (position !== null) oneOf(position, POSITIONS, 'position');
  try {
    const { rows } = await query(
      `UPDATE team_members SET jersey_number = $1, position = $2
        WHERE team_id = $3 AND user_id = $4 RETURNING *`,
      [jersey, position, teamId, userId]
    );
    if (!rows[0]) throw new HttpError(404, 'Игрок не найден в команде');
    res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Этот номер уже занят');
    throw err;
  }
}));

// DELETE /api/teams/:id/members/:userId
router.delete('/:id/members/:userId', authenticate, asyncHandler(async (req, res) => {
  const teamId = parseId(req.params.id);
  const userId = parseId(req.params.userId, 'userId');
  await assertManager(req, teamId);
  const team = await query('SELECT captain_id FROM teams WHERE id = $1', [teamId]);
  if (!team.rows[0]) throw new HttpError(404, 'Команда не найдена');
  if (team.rows[0].captain_id === userId) {
    throw new HttpError(400, 'Капитана нельзя удалить из состава');
  }
  const { rowCount } = await query(
    'DELETE FROM team_members WHERE team_id = $1 AND user_id = $2',
    [teamId, userId]
  );
  if (!rowCount) throw new HttpError(404, 'Игрок не найден в команде');
  res.status(204).end();
}));

export default router;
