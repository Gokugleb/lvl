import { HttpError } from './httpError.js';

// Проверка результата матча (до 3 выигранных партий, максимум 5 партий).
// Правила партии: до 25 очков (пятая — до 15), минимальный перевес 2 очка.
export function validateSets(sets) {
  if (!Array.isArray(sets) || sets.length < 3 || sets.length > 5) {
    throw new HttpError(400, 'В матче должно быть от 3 до 5 партий');
  }
  let homeSets = 0;
  let awaySets = 0;

  sets.forEach((s, i) => {
    const n = i + 1;
    const home = s?.home;
    const away = s?.away;
    if (!Number.isInteger(home) || !Number.isInteger(away) || home < 0 || away < 0) {
      throw new HttpError(400, `Партия ${n}: счёт должен быть целыми неотрицательными числами`);
    }
    if (homeSets === 3 || awaySets === 3) {
      throw new HttpError(400, `Партия ${n} лишняя: матч уже завершён`);
    }
    const target = n === 5 ? 15 : 25;
    const win = Math.max(home, away);
    const lose = Math.min(home, away);
    if (win < target || win - lose < 2 || (win > target && win - lose !== 2)) {
      throw new HttpError(400, `Партия ${n}: некорректный счёт ${home}:${away}`);
    }
    if (home > away) homeSets += 1;
    else awaySets += 1;
  });

  if (homeSets !== 3 && awaySets !== 3) {
    throw new HttpError(400, 'Матч не завершён: ни одна команда не выиграла 3 партии');
  }
  return sets.map((s, i) => ({ setNumber: i + 1, home: s.home, away: s.away }));
}
