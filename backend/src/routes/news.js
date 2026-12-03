import { Router } from 'express';
import { query } from '../db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { parseId, reqString } from '../utils/validate.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();
const admin = [authenticate, requireRole('admin')];

router.get('/', asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const { rows } = await query(
    `SELECT n.id, n.title, n.body, n.published_at, u.full_name AS author
       FROM news n LEFT JOIN users u ON u.id = n.author_id
      ORDER BY n.published_at DESC
      LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT n.id, n.title, n.body, n.published_at, u.full_name AS author
       FROM news n LEFT JOIN users u ON u.id = n.author_id
      WHERE n.id = $1`,
    [parseId(req.params.id)]
  );
  if (!rows[0]) throw new HttpError(404, 'Новость не найдена');
  res.json(rows[0]);
}));

router.post('/', admin, asyncHandler(async (req, res) => {
  const title = reqString(req.body?.title, 'заголовок', { max: 200 });
  const body = reqString(req.body?.body, 'текст', { max: 20000 });
  const { rows } = await query(
    'INSERT INTO news (title, body, author_id) VALUES ($1, $2, $3) RETURNING *',
    [title, body, req.user.id]
  );
  res.status(201).json(rows[0]);
}));

router.put('/:id', admin, asyncHandler(async (req, res) => {
  const title = reqString(req.body?.title, 'заголовок', { max: 200 });
  const body = reqString(req.body?.body, 'текст', { max: 20000 });
  const { rows } = await query(
    'UPDATE news SET title = $1, body = $2 WHERE id = $3 RETURNING *',
    [title, body, parseId(req.params.id)]
  );
  if (!rows[0]) throw new HttpError(404, 'Новость не найдена');
  res.json(rows[0]);
}));

router.delete('/:id', admin, asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM news WHERE id = $1', [parseId(req.params.id)]);
  if (!rowCount) throw new HttpError(404, 'Новость не найдена');
  res.status(204).end();
}));

export default router;
