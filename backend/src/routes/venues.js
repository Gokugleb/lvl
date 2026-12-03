import { Router } from 'express';
import { query } from '../db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { parseId, reqString } from '../utils/validate.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();
const admin = [authenticate, requireRole('admin')];

router.get('/', asyncHandler(async (_req, res) => {
  const { rows } = await query('SELECT * FROM venues ORDER BY name');
  res.json(rows);
}));

router.post('/', admin, asyncHandler(async (req, res) => {
  const name = reqString(req.body?.name, 'название', { max: 150 });
  const address = reqString(req.body?.address, 'адрес');
  const { rows } = await query(
    'INSERT INTO venues (name, address) VALUES ($1, $2) RETURNING *',
    [name, address]
  );
  res.status(201).json(rows[0]);
}));

router.put('/:id', admin, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const name = reqString(req.body?.name, 'название', { max: 150 });
  const address = reqString(req.body?.address, 'адрес');
  const { rows } = await query(
    'UPDATE venues SET name = $1, address = $2 WHERE id = $3 RETURNING *',
    [name, address, id]
  );
  if (!rows[0]) throw new HttpError(404, 'Зал не найден');
  res.json(rows[0]);
}));

router.delete('/:id', admin, asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM venues WHERE id = $1', [parseId(req.params.id)]);
  if (!rowCount) throw new HttpError(404, 'Зал не найден');
  res.status(204).end();
}));

export default router;
