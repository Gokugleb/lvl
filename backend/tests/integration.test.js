// Интеграционные тесты: API + настоящая база PostgreSQL.
// Нужна отдельная тестовая база, она пересоздаётся из db/schema.sql перед тестами.
// Запуск: TEST_DATABASE_URL=postgres://postgres:пароль@localhost:5432/lvl_test npm test
import { readFileSync } from 'node:fs';
import request from 'supertest';

const url = process.env.TEST_DATABASE_URL;
const run = url ? describe : describe.skip;

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret';
if (url) process.env.DATABASE_URL = url;

const { default: app } = await import('../src/app.js');
const { pool } = await import('../src/db.js');

run('интеграция с PostgreSQL', () => {
  let adminToken;
  let userToken;
  let teamId;

  beforeAll(async () => {
    const schema = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');
    await pool.query(schema);
    // Пароль администратора из тестовых данных, хеш ставим как в seed.js
    const bcrypt = (await import('bcryptjs')).default;
    await pool.query("UPDATE users SET password_hash = $1 WHERE email = 'admin@lvl.local'", [
      await bcrypt.hash('admin12345', 4),
    ]);
  });

  afterAll(async () => {
    await pool.end();
  });

  test('регистрация сохраняет пользователя с хешем пароля', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'Test@Mail.ru',
      password: 'password123',
      fullName: 'Тестовый Игрок',
    });
    expect(res.status).toBe(201);
    userToken = res.body.token;

    const { rows } = await pool.query("SELECT * FROM users WHERE email = 'test@mail.ru'");
    expect(rows).toHaveLength(1);
    expect(rows[0].role).toBe('player');
    expect(rows[0].password_hash).not.toBe('password123');
    expect(rows[0].password_hash.startsWith('$2')).toBe(true);
  });

  test('вход администратора', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@lvl.local', password: 'admin12345' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('admin');
    adminToken = res.body.token;
  });

  test('CRUD команды: создание, чтение, изменение, удаление', async () => {
    const created = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Тестовая команда' });
    expect(created.status).toBe(201);
    teamId = created.body.id;

    const read = await request(app).get(`/api/teams/${teamId}`);
    expect(read.status).toBe(200);
    expect(read.body.members).toHaveLength(1); // капитан сразу в составе

    const updated = await request(app)
      .put(`/api/teams/${teamId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Новое название' });
    expect(updated.body.name).toBe('Новое название');

    const removed = await request(app)
      .delete(`/api/teams/${teamId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(removed.status).toBe(204);
    const { rowCount } = await pool.query('SELECT 1 FROM team_members WHERE team_id = $1', [teamId]);
    expect(rowCount).toBe(0); // состав удалился каскадно
  });

  test('уникальность названия команды проверяется базой — 409', async () => {
    const res = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Ястребы' });
    expect(res.status).toBe(409);
  });

  test('попытка SQL-инъекции не ломает запрос', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: "' OR '1'='1", password: "' OR '1'='1" });
    expect(res.status).toBe(401);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM users');
    expect(rows[0].n).toBe(6);
  });

  test('результат матча пересчитывает турнирную таблицу', async () => {
    const res = await request(app)
      .put('/api/matches/4/result')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sets: [{ home: 25, away: 10 }, { home: 25, away: 11 }, { home: 25, away: 12 }] });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('finished');

    const table = await request(app).get('/api/seasons/1/standings');
    const groza = table.body.find((t) => t.name === 'Грозовые');
    expect(groza.wins).toBe(1);
    expect(groza.points).toBe(3);
  });

  test('капитана команды удалить нельзя — 409, а не 500', async () => {
    const res = await request(app)
      .delete('/api/users/2')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/капитан команды/);
  });

  test('игрок не может удалить пользователя — 403', async () => {
    const res = await request(app)
      .delete('/api/users/2')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(403);
  });
});
