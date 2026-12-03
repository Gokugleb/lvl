// Проставляет реальные bcrypt-хеши тестовым пользователям из schema.sql.
// Запуск: npm run seed
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const ADMIN_PASSWORD = 'admin12345';
const PLAYER_PASSWORD = 'player12345';

const adminHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
const playerHash = await bcrypt.hash(PLAYER_PASSWORD, 10);

await pool.query(
  `UPDATE users SET password_hash = $1 WHERE email = 'admin@lvl.local'`,
  [adminHash]
);
await pool.query(
  `UPDATE users SET password_hash = $1 WHERE password_hash = 'REPLACE_WITH_BCRYPT_HASH'`,
  [playerHash]
);

console.log('Готово.');
console.log(`  admin@lvl.local  / ${ADMIN_PASSWORD}`);
console.log(`  ivanov@lvl.local / ${PLAYER_PASSWORD}  (и остальные игроки)`);
await pool.end();
