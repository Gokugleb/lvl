import { Router } from 'express';
import { query } from '../db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { oneOf, parseId, reqString } from '../utils/validate.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();
const COLUMNS = 'id, email, full_name, phone, role, created_at';

// PATCH /api/users/me — свой профиль
router.patch('/me', authenticate, asyncHandler(async (req, res) => {
  const fullName = reqString(req.body?.fullName, 'имя', { min: 2, max: 150 });
  const phone = req.body?.phone ? reqString(req.body.phone, 'телефон', { max: 30 }) : null;
  const { rows } = await query(
    `UPDATE users SET full_name = $1, phone = $2 WHERE id = $3 RETURNING ${COLUMNS}`,
    [fullName, phone, req.user.id]
  );
  res.json(rows[0]);
}));

// Далее — только администратор
router.use(authenticate, requireRole('admin'));

router.get('/', asyncHandler(async (_req, res) => {
  const { rows } = await query(`SELECT ${COLUMNS} FROM users ORDER BY id`);
  res.json(rows);
}));

router.patch('/:id/role', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const role = oneOf(req.body?.role, ['player', 'admin'], 'role');
  if (id === req.user.id) throw new HttpError(400, 'Нельзя менять собственную роль');
  const { rows } = await query(
    `UPDATE users SET role = $1 WHERE id = $2 RETURNING ${COLUMNS}`,
    [role, id]
  );
  if (!rows[0]) throw new HttpError(404, 'Пользователь не найден');
  res.json(rows[0]);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === req.user.id) throw new HttpError(400, 'Нельзя удалить самого себя');
  const captain = await query('SELECT name FROM teams WHERE captain_id = $1', [id]);
  if (captain.rows[0]) {
    throw new HttpError(409, `Пользователь — капитан команды «${captain.rows[0].name}», сначала удалите команду`);
  }
  const { rowCount } = await query('DELETE FROM users WHERE id = $1', [id]);
  if (!rowCount) throw new HttpError(404, 'Пользователь не найден');
  res.status(204).end();
}));

export default router;
