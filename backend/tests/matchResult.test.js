import { validateSets } from '../src/utils/matchResult.js';

const s = (home, away) => ({ home, away });

describe('validateSets', () => {
  test('принимает победу 3:0', () => {
    expect(validateSets([s(25, 20), s(25, 22), s(25, 18)])).toHaveLength(3);
  });

  test('принимает 3:2 с короткой пятой партией до 15', () => {
    const sets = [s(25, 23), s(21, 25), s(25, 19), s(23, 25), s(15, 12)];
    expect(validateSets(sets)).toHaveLength(5);
  });

  test('принимает счёт с перевесом в 2 очка после 25', () => {
    expect(() => validateSets([s(26, 24), s(25, 10), s(25, 10)])).not.toThrow();
  });

  test('нумерует партии с единицы', () => {
    const result = validateSets([s(25, 20), s(25, 22), s(25, 18)]);
    expect(result.map((x) => x.setNumber)).toEqual([1, 2, 3]);
  });

  test.each([
    ['две партии', [s(25, 20), s(25, 22)]],
    ['счёт 25:24', [s(25, 24), s(25, 22), s(25, 18)]],
    ['счёт 27:24', [s(27, 24), s(25, 22), s(25, 18)]],
    ['лишняя партия после 3:0', [s(25, 20), s(25, 22), s(25, 18), s(25, 10)]],
    ['нет победителя после трёх партий', [s(25, 20), s(20, 25), s(25, 18)]],
    ['пятая партия до 25', [s(25, 20), s(20, 25), s(25, 18), s(20, 25), s(25, 20)]],
    ['нечисловой счёт', [{ home: '25', away: 20 }, s(25, 22), s(25, 18)]],
    ['не массив', null],
  ])('отклоняет: %s', (_name, sets) => {
    expect(() => validateSets(sets)).toThrow();
  });
});
