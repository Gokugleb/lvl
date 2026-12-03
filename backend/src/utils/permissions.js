import { query } from '../db.js';

// Админ или капитан этой команды.
export async function canManageTeam(user, teamId) {
  if (user.role === 'admin') return true;
  const { rows } = await query('SELECT 1 FROM teams WHERE id = $1 AND captain_id = $2', [
    teamId,
    user.id,
  ]);
  return rows.length > 0;
}
