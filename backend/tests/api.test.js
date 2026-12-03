import { jest } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret';

// База данных подменяется заглушкой: тесты не требуют PostgreSQL.
const query = jest.fn();
const clientQuery = jest.fn().mockResolvedValue({ rows: [], rowCount: 0 });
const withTransaction = jest.fn(async (fn) => fn({ query: clientQuery }));
jest.unstable_mockModule('../src/db.js', () => ({
  query,
  withTransaction,
  pool: { end: jest.fn() },
}));

const { default: app } = await import('../src/app.js');

const token = (role, id = 1) => jwt.sign({ id, role }, process.env.JWT_SECRET);
const adminAuth = () => ({ Authorization: `Bearer ${token('admin')}` });
const playerAuth = () => ({ Authorization: `Bearer ${token('player', 2)}` });

beforeEach(() => {
  query.mockReset();
  clientQuery.mockClear();
});

describe('система', () => {
  test('GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('неизвестный маршрут даёт 404', async () => {
    const res = await request(app).get('/api/nothing');
    expect(res.status).toBe(404);
  });

  test('битый JSON даёт 400', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{bad json');
    expect(res.status).toBe(400);
  });

  test('документация OpenAPI доступна', async () => {
    const res = await request(app).get('/api/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/api/matches/{id}/result']).toBeDefined();
  });

  test('заголовок X-Powered-By отключён', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('регистрация', () => {
  const valid = { email: 'New@Mail.com', password: 'password123', fullName: 'Новый Игрок' };

  test('некорректный email — 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...valid, email: 'abc' });
    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  test('короткий пароль — 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...valid, password: '123' });
    expect(res.status).toBe(400);
  });

  test('успех — 201, токен, пароль не возвращается, роль игрок', async () => {
    query.mockResolvedValueOnce({
      rows: [{ id: 5, email: 'new@mail.com', full_name: 'Новый Игрок', phone: null, role: 'player', password_hash: 'x' }],
    });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, role: 'admin' }); // попытка выдать себе роль админа
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('player');
    expect(JSON.stringify(res.body)).not.toContain('password');
    // email нормализован, а роль в запрос к БД не передаётся
    const [sql, params] = query.mock.calls[0];
    expect(sql).not.toMatch(/role/);
    expect(params[0]).toBe('new@mail.com');
  });

  test('повторный email — 409', async () => {
    query.mockRejectedValueOnce({ code: '23505' });
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(res.status).toBe(409);
  });
});

describe('вход', () => {
  test('неизвестный email и неверный пароль дают одинаковый ответ', async () => {
    const hash = await bcrypt.hash('secret123', 4);
    query.mockResolvedValueOnce({ rows: [] });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'a@b.cc', password: 'secret123' });

    query.mockResolvedValueOnce({ rows: [{ id: 1, email: 'a@b.cc', password_hash: hash, role: 'player' }] });
    const wrong = await request(app).post('/api/auth/login').send({ email: 'a@b.cc', password: 'wrong-pass' });

    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  test('верные данные — токен', async () => {
    const hash = await bcrypt.hash('secret123', 4);
    query.mockResolvedValueOnce({
      rows: [{ id: 1, email: 'a@b.cc', full_name: 'А Б', phone: null, role: 'player', password_hash: hash }],
    });
    const res = await request(app).post('/api/auth/login').send({ email: 'a@b.cc', password: 'secret123' });
    expect(res.status).toBe(200);
    const payload = jwt.verify(res.body.token, process.env.JWT_SECRET);
    expect(payload).toMatchObject({ id: 1, role: 'player' });
  });
});

describe('доступ по ролям', () => {
  test('/me без токена — 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('поддельный токен — 401', async () => {
    const fake = jwt.sign({ id: 1, role: 'admin' }, 'other-secret');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${fake}`);
    expect(res.status).toBe(401);
  });

  test('список пользователей без токена — 401', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });

  test('игрок не может создать зал — 403', async () => {
    const res = await request(app)
      .post('/api/venues')
      .set(playerAuth())
      .send({ name: 'Зал', address: 'ул. Тестовая' });
    expect(res.status).toBe(403);
    expect(query).not.toHaveBeenCalled();
  });

  test('админ создаёт зал — 201', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 3, name: 'Зал', address: 'ул. Тестовая' }] });
    const res = await request(app)
      .post('/api/venues')
      .set(adminAuth())
      .send({ name: 'Зал', address: 'ул. Тестовая' });
    expect(res.status).toBe(201);
    expect(res.body.id).toBe(3);
  });

  test('админ не может сменить собственную роль — 400', async () => {
    const res = await request(app)
      .patch('/api/users/1/role')
      .set(adminAuth())
      .send({ role: 'player' });
    expect(res.status).toBe(400);
  });
});

describe('валидация параметров', () => {
  test('некорректный id команды — 400', async () => {
    const res = await request(app).get('/api/teams/abc');
    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  test('команда не найдена — 404', async () => {
    query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/api/teams/999');
    expect(res.status).toBe(404);
  });
});

describe('турнирная таблица', () => {
  test('места нумеруются по порядку строк', async () => {
    query.mockResolvedValueOnce({
      rows: [
        { team_id: 2, name: 'Грозовые', played: 2, wins: 2, losses: 0, sets_won: 6, sets_lost: 1, points: 6 },
        { team_id: 1, name: 'Ястребы', played: 2, wins: 1, losses: 1, sets_won: 4, sets_lost: 4, points: 4 },
      ],
    });
    const res = await request(app).get('/api/seasons/1/standings');
    expect(res.status).toBe(200);
    expect(res.body.map((r) => r.place)).toEqual([1, 2]);
    expect(res.body[0].name).toBe('Грозовые');
  });
});

describe('результат матча', () => {
  const scheduled = { id: 1, status: 'scheduled', scheduled_at: '2026-12-03T19:00:00Z', venue_id: 1, sets: [] };

  test('некорректный счёт — 400, запись в БД не выполняется', async () => {
    query.mockResolvedValueOnce({ rows: [scheduled] });
    const res = await request(app)
      .put('/api/matches/1/result')
      .set(adminAuth())
      .send({ sets: [{ home: 25, away: 24 }, { home: 25, away: 22 }, { home: 25, away: 18 }] });
    expect(res.status).toBe(400);
    expect(withTransaction).not.toHaveBeenCalled();
  });

  test('игрок не может вносить результат — 403', async () => {
    const res = await request(app)
      .put('/api/matches/1/result')
      .set(playerAuth())
      .send({ sets: [] });
    expect(res.status).toBe(403);
  });

  test('отменённый матч — 400', async () => {
    query.mockResolvedValueOnce({ rows: [{ ...scheduled, status: 'cancelled' }] });
    const res = await request(app)
      .put('/api/matches/1/result')
      .set(adminAuth())
      .send({ sets: [{ home: 25, away: 20 }, { home: 25, away: 22 }, { home: 25, away: 18 }] });
    expect(res.status).toBe(400);
  });

  test('корректный результат записывается в транзакции — 200', async () => {
    query
      .mockResolvedValueOnce({ rows: [scheduled] })
      .mockResolvedValueOnce({ rows: [{ ...scheduled, status: 'finished' }] });
    const res = await request(app)
      .put('/api/matches/1/result')
      .set(adminAuth())
      .send({ sets: [{ home: 25, away: 20 }, { home: 25, away: 22 }, { home: 25, away: 18 }] });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('finished');
    // DELETE старых партий + 3 INSERT + UPDATE статуса
    expect(clientQuery).toHaveBeenCalledTimes(5);
  });
});
