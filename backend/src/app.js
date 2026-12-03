import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import 'dotenv/config';
import openapi from './docs/openapi.js';
import authRoutes from './routes/auth.js';
import usersRoutes from './routes/users.js';
import teamsRoutes from './routes/teams.js';
import seasonsRoutes from './routes/seasons.js';
import venuesRoutes from './routes/venues.js';
import matchesRoutes from './routes/matches.js';
import newsRoutes from './routes/news.js';

const app = express();
const isTest = process.env.NODE_ENV === 'test';

app.disable('x-powered-by');

// Swagger UI использует inline-скрипты, поэтому для /api/docs строгий CSP от helmet не применяется.
const secureHeaders = helmet();
app.use((req, res, next) =>
  req.path.startsWith('/api/docs') ? next() : secureHeaders(req, res, next)
);

app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));

// Ограничение частоты запросов: защита от перебора паролей и флуда.
const limiterOptions = { standardHeaders: true, legacyHeaders: false, skip: () => isTest };
const apiLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 60 * 1000,
  limit: 300,
  message: { error: 'Слишком много запросов, попробуйте позже' },
});
const authLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { error: 'Слишком много попыток, повторите через 15 минут' },
});
app.use('/api', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Документация
app.get('/api/openapi.json', (_req, res) => res.json(openapi));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/teams', teamsRoutes);
app.use('/api/seasons', seasonsRoutes);
app.use('/api/venues', venuesRoutes);
app.use('/api/matches', matchesRoutes);
app.use('/api/news', newsRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Маршрут не найден' }));

// Ошибки PostgreSQL, которые не перехвачены в обработчиках, приводим к понятным кодам.
const PG_ERRORS = {
  '23505': [409, 'Такая запись уже существует'],
  '23503': [409, 'Операция невозможна: есть связанные данные'],
  '23001': [409, 'Операция невозможна: есть связанные данные'],
  '23514': [400, 'Данные нарушают ограничения базы'],
  '22P02': [400, 'Некорректный формат данных'],
  '22007': [400, 'Некорректный формат даты'],
};

// Общий обработчик ошибок
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Некорректный JSON в теле запроса' });
  }
  const pg = PG_ERRORS[err.code];
  const status = err.status || (pg ? pg[0] : 500);
  const message = err.status ? err.message : pg ? pg[1] : 'Внутренняя ошибка сервера';
  if (status === 500) console.error(err);
  res.status(status).json({ error: message });
});

export default app;
