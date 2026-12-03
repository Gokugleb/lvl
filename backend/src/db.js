import pg from 'pg';
import 'dotenv/config';

// DATE (oid 1082) возвращаем строкой 'YYYY-MM-DD', без преобразования в Date и сдвигов часовых поясов.
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

// Все запросы в проекте — параметризованные ($1, $2, ...): защита от SQL-инъекций.
export const query = (text, params) => pool.query(text, params);

// Выполняет fn(client) в транзакции: COMMIT при успехе, ROLLBACK при ошибке.
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
