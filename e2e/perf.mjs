// Замер времени отклика API: по 60 последовательных запросов к каждому эндпоинту,
// выводит среднее время и 95-й перцентиль.
// Запуск: npm run perf   (backend должен быть запущен)
const API = process.env.API_URL || 'http://127.0.0.1:3000';
// API ограничивает 300 запросов в минуту (express-rate-limit), поэтому берём по 60 запросов.
const N = 60;

const login = await fetch(`${API}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'admin@lvl.local', password: 'admin12345' }),
}).then((r) => r.json());
const auth = { Authorization: `Bearer ${login.token}` };

const endpoints = [
  ['GET /api/teams', '/api/teams', {}],
  ['GET /api/matches?seasonId=1', '/api/matches?seasonId=1', {}],
  ['GET /api/seasons/1/standings', '/api/seasons/1/standings', {}],
  ['GET /api/users (админ)', '/api/users', auth],
];

console.log('| Запрос | Среднее, мс | 95-й перцентиль, мс |');
console.log('|---|---|---|');
for (const [name, path, headers] of endpoints) {
  const times = [];
  for (let i = 0; i < N; i++) {
    const t = performance.now();
    const res = await fetch(API + path, { headers });
    if (!res.ok) throw new Error(`${name}: ответ ${res.status}`);
    await res.text();
    times.push(performance.now() - t);
  }
  times.sort((a, b) => a - b);
  const avg = times.reduce((s, x) => s + x, 0) / N;
  const p95 = times[Math.floor(N * 0.95)];
  console.log(`| ${name} | ${avg.toFixed(1)} | ${p95.toFixed(1)} |`);
}
