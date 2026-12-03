import { HttpError } from './httpError.js';

export function parseId(value, name = 'id') {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `Некорректный ${name}`);
  return n;
}

export function reqString(value, field, { min = 1, max = 255 } = {}) {
  if (typeof value !== 'string') throw new HttpError(400, `Поле «${field}» обязательно`);
  const v = value.trim();
  if (v.length < min || v.length > max) {
    throw new HttpError(400, `Поле «${field}»: длина от ${min} до ${max} символов`);
  }
  return v;
}

export function reqDate(value, field) {
  const d = new Date(value);
  if (typeof value !== 'string' || Number.isNaN(d.getTime())) {
    throw new HttpError(400, `Поле «${field}»: некорректная дата`);
  }
  return value;
}

export function oneOf(value, allowed, field) {
  if (!allowed.includes(value)) {
    throw new HttpError(400, `Поле «${field}»: допустимо ${allowed.join(', ')}`);
  }
  return value;
}
