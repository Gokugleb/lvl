import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { authenticate, signToken } from '../middleware/auth.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (u) => ({
  id: u.id,
  email: u.email,
  fullName: u.full_name,
  phone: u.phone,
  role: u.role,
});

// POST /api/auth/register — роль всегда 'player', из тела запроса она не читается.
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { email, password, fullName, phone } = req.body ?? {};

    if (typeof email !== 'string' || !EMAIL_RE.test(email)) {
      throw new HttpError(400, 'Некорректный email');
    }
    if (typeof password !== 'string' || password.length < 8) {
      throw new HttpError(400, 'Пароль должен содержать минимум 8 символов');
    }
    if (typeof fullName !== 'string' || fullName.trim().length < 2) {
      throw new HttpError(400, 'Укажите имя и фамилию');
    }

    const hash = await bcrypt.hash(password, 10);
    try {
      const { rows } = await query(
        `INSERT INTO users (email, password_hash, full_name, phone)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [email.toLowerCase().trim(), hash, fullName.trim(), phone || null]
      );
      const user = rows[0];
      res.status(201).json({ token: signToken(user), user: publicUser(user) });
    } catch (err) {
      if (err.code === '23505') throw new HttpError(409, 'Email уже зарегистрирован');
      throw err;
    }
  })
);

// POST /api/auth/login
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new HttpError(400, 'Укажите email и пароль');
    }

    const { rows } = await query('SELECT * FROM users WHERE email = $1', [
      email.toLowerCase().trim(),
    ]);
    const user = rows[0];
    // Одинаковое сообщение для «нет пользователя» и «неверный пароль».
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) throw new HttpError(401, 'Неверный email или пароль');

    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

// GET /api/auth/me — текущий пользователь и команды, где он капитан.
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (!rows[0]) throw new HttpError(401, 'Пользователь не найден');

    const captain = await query('SELECT id, name FROM teams WHERE captain_id = $1', [
      req.user.id,
    ]);
    res.json({
      user: publicUser(rows[0]),
      captainOf: captain.rows,
      isCaptain: captain.rows.length > 0,
    });
  })
);

export default router;
