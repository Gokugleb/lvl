import jwt from 'jsonwebtoken';
import { HttpError } from '../utils/httpError.js';

export function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function readToken(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

// Требует валидный токен. Кладёт { id, role } в req.user.
export function authenticate(req, _res, next) {
  const token = readToken(req);
  if (!token) return next(new HttpError(401, 'Требуется авторизация'));
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.id, role: payload.role };
    next();
  } catch {
    next(new HttpError(401, 'Токен недействителен или истёк'));
  }
}

// Токен не обязателен (для публичных эндпоинтов, где роль влияет на ответ).
export function optionalAuth(req, _res, next) {
  const token = readToken(req);
  if (token) {
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      req.user = { id: payload.id, role: payload.role };
    } catch {
      /* невалидный токен трактуем как гостя */
    }
  }
  next();
}

// Проверка роли: requireRole('admin')
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Требуется авторизация'));
  if (!roles.includes(req.user.role)) {
    return next(new HttpError(403, 'Недостаточно прав'));
  }
  next();
};
