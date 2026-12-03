import app from './app.js';
import { pool } from './db.js';

if (!process.env.JWT_SECRET) {
  console.error('Не задан JWT_SECRET. Скопируйте .env.example в .env и заполните.');
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 16) {
  console.warn('Предупреждение: JWT_SECRET короче 16 символов — используйте длинную случайную строку.');
}

const port = process.env.PORT || 3000;
const server = app.listen(port, () => {
  console.log(`ЛВЛ API: http://localhost:${port}`);
  console.log(`Документация: http://localhost:${port}/api/docs`);
});

process.on('SIGINT', async () => {
  server.close();
  await pool.end();
  process.exit(0);
});
