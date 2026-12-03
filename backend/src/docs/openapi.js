// Описание API в формате OpenAPI 3.0. Swagger UI: /api/docs, JSON: /api/openapi.json
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ content: { 'application/json': { schema } } });
const arrayOf = (name) => ({ type: 'array', items: ref(name) });
const pathId = (name = 'id') => ({ name, in: 'path', required: true, schema: { type: 'integer' } });
const query = (name, schema = { type: 'integer' }) => ({ name, in: 'query', schema });
const err = { description: 'Ошибка', ...json(ref('Error')) };

function op(tag, summary, { secured = false, body, params = [], status = '200', schema } = {}) {
  const responses = {
    [status]: schema ? { description: 'Успешно', ...json(schema) } : { description: 'Успешно' },
    400: err,
  };
  if (secured) {
    responses[401] = err;
    responses[403] = err;
  }
  if (params.some((p) => p.in === 'path')) responses[404] = err;
  return {
    tags: [tag],
    summary,
    ...(secured ? { security: [{ bearerAuth: [] }] } : {}),
    ...(params.length ? { parameters: params } : {}),
    ...(body ? { requestBody: { required: true, ...json(body) } } : {}),
    responses,
  };
}

const obj = (properties, required = []) => ({ type: 'object', properties, ...(required.length ? { required } : {}) });
const str = { type: 'string' };
const int = { type: 'integer' };
const dt = { type: 'string', format: 'date-time' };

const spec = {
  openapi: '3.0.3',
  info: {
    title: 'ЛВЛ — API любительской волейбольной лиги',
    version: '1.0.0',
    description:
      'Роли: гость (без токена), player, captain (капитан команды), admin. ' +
      'Токен передаётся в заголовке `Authorization: Bearer <token>`.',
  },
  servers: [{ url: '/' }],
  tags: ['Auth', 'Users', 'Teams', 'Seasons', 'Matches', 'Venues', 'News', 'System'].map((name) => ({ name })),
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: obj({ error: str }),
      User: obj({ id: int, email: str, fullName: str, phone: { ...str, nullable: true }, role: { type: 'string', enum: ['player', 'admin'] } }),
      AuthResult: obj({ token: str, user: ref('User') }),
      Register: obj({ email: str, password: { ...str, minLength: 8 }, fullName: str, phone: str }, ['email', 'password', 'fullName']),
      Login: obj({ email: str, password: str }, ['email', 'password']),
      Me: obj({ user: ref('User'), isCaptain: { type: 'boolean' }, captainOf: { type: 'array', items: obj({ id: int, name: str }) } }),
      Team: obj({ id: int, name: str, captain_id: int, captain: str, members_count: int }),
      TeamName: obj({ name: str }, ['name']),
      Member: obj({ email: str, jerseyNumber: { type: 'integer', minimum: 1, maximum: 99 }, position: { type: 'string', enum: ['setter', 'outside', 'middle', 'opposite', 'libero'] } }),
      Season: obj({ id: int, name: str, start_date: { type: 'string', format: 'date' }, end_date: { type: 'string', format: 'date' }, status: { type: 'string', enum: ['planned', 'active', 'finished'] } }),
      SeasonInput: obj({ name: str, startDate: { type: 'string', format: 'date' }, endDate: { type: 'string', format: 'date' }, status: { type: 'string', enum: ['planned', 'active', 'finished'] } }, ['name', 'startDate', 'endDate']),
      Standing: obj({ place: int, team_id: int, name: str, played: int, wins: int, losses: int, sets_won: int, sets_lost: int, points: int }),
      SetScore: obj({ home: int, away: int }, ['home', 'away']),
      Result: obj({ sets: { type: 'array', minItems: 3, maxItems: 5, items: ref('SetScore') } }, ['sets']),
      Match: obj({ id: int, season_id: int, scheduled_at: dt, status: { type: 'string', enum: ['scheduled', 'finished', 'cancelled'] }, home_team_id: int, home_team: str, away_team_id: int, away_team: str, venue_id: int, venue: str, sets: { type: 'array', items: obj({ set: int, home: int, away: int }) } }),
      MatchInput: obj({ seasonId: int, homeTeamId: int, awayTeamId: int, venueId: int, scheduledAt: dt }, ['seasonId', 'homeTeamId', 'awayTeamId', 'scheduledAt']),
      Venue: obj({ id: int, name: str, address: str }),
      VenueInput: obj({ name: str, address: str }, ['name', 'address']),
      News: obj({ id: int, title: str, body: str, published_at: dt, author: str }),
      NewsInput: obj({ title: str, body: str }, ['title', 'body']),
    },
  },
  paths: {
    '/api/health': { get: op('System', 'Проверка работоспособности') },

    '/api/auth/register': { post: op('Auth', 'Регистрация (роль всегда player)', { body: ref('Register'), status: '201', schema: ref('AuthResult') }) },
    '/api/auth/login': { post: op('Auth', 'Вход', { body: ref('Login'), schema: ref('AuthResult') }) },
    '/api/auth/me': { get: op('Auth', 'Текущий пользователь', { secured: true, schema: ref('Me') }) },

    '/api/users': { get: op('Users', 'Список пользователей (admin)', { secured: true, schema: arrayOf('User') }) },
    '/api/users/me': { patch: op('Users', 'Изменить свой профиль', { secured: true, body: obj({ fullName: str, phone: str }, ['fullName']) }) },
    '/api/users/{id}/role': { patch: op('Users', 'Сменить роль (admin)', { secured: true, params: [pathId()], body: obj({ role: { type: 'string', enum: ['player', 'admin'] } }, ['role']) }) },
    '/api/users/{id}': { delete: op('Users', 'Удалить пользователя (admin)', { secured: true, params: [pathId()], status: '204' }) },

    '/api/teams': {
      get: op('Teams', 'Список команд', { schema: arrayOf('Team') }),
      post: op('Teams', 'Создать команду (автор становится капитаном)', { secured: true, body: ref('TeamName'), status: '201' }),
    },
    '/api/teams/{id}': {
      get: op('Teams', 'Команда с составом', { params: [pathId()] }),
      put: op('Teams', 'Переименовать (капитан, admin)', { secured: true, params: [pathId()], body: ref('TeamName') }),
      delete: op('Teams', 'Удалить (капитан, admin)', { secured: true, params: [pathId()], status: '204' }),
    },
    '/api/teams/{id}/members': { post: op('Teams', 'Добавить игрока по email (капитан, admin)', { secured: true, params: [pathId()], body: ref('Member'), status: '201' }) },
    '/api/teams/{id}/members/{userId}': {
      patch: op('Teams', 'Изменить номер и амплуа', { secured: true, params: [pathId(), pathId('userId')], body: obj({ jerseyNumber: int, position: str }) }),
      delete: op('Teams', 'Удалить игрока из состава', { secured: true, params: [pathId(), pathId('userId')], status: '204' }),
    },

    '/api/seasons': {
      get: op('Seasons', 'Список сезонов', { schema: arrayOf('Season') }),
      post: op('Seasons', 'Создать сезон (admin)', { secured: true, body: ref('SeasonInput'), status: '201' }),
    },
    '/api/seasons/{id}': {
      get: op('Seasons', 'Сезон', { params: [pathId()], schema: ref('Season') }),
      put: op('Seasons', 'Изменить сезон (admin)', { secured: true, params: [pathId()], body: ref('SeasonInput') }),
      delete: op('Seasons', 'Удалить сезон (admin)', { secured: true, params: [pathId()], status: '204' }),
    },
    '/api/seasons/{id}/standings': { get: op('Seasons', 'Турнирная таблица', { params: [pathId()], schema: arrayOf('Standing') }) },
    '/api/seasons/{id}/teams': {
      get: op('Seasons', 'Команды сезона (admin видит все заявки)', { params: [pathId()] }),
      post: op('Seasons', 'Подать заявку на сезон (капитан)', { secured: true, params: [pathId()], body: obj({ teamId: int }, ['teamId']), status: '201' }),
    },
    '/api/seasons/{id}/teams/{teamId}': {
      patch: op('Seasons', 'Одобрить или отклонить заявку (admin)', { secured: true, params: [pathId(), pathId('teamId')], body: obj({ status: { type: 'string', enum: ['pending', 'approved', 'rejected'] } }, ['status']) }),
    },

    '/api/matches': {
      get: op('Matches', 'Расписание и результаты', {
        params: [query('seasonId'), query('teamId'), query('status', { type: 'string', enum: ['scheduled', 'finished', 'cancelled'] }), query('from', dt), query('to', dt)],
        schema: arrayOf('Match'),
      }),
      post: op('Matches', 'Создать матч (admin)', { secured: true, body: ref('MatchInput'), status: '201', schema: ref('Match') }),
    },
    '/api/matches/{id}': {
      get: op('Matches', 'Матч', { params: [pathId()], schema: ref('Match') }),
      put: op('Matches', 'Перенести, сменить зал или отменить (admin)', { secured: true, params: [pathId()], body: obj({ scheduledAt: dt, venueId: int, status: { type: 'string', enum: ['scheduled', 'cancelled'] } }), schema: ref('Match') }),
      delete: op('Matches', 'Удалить матч (admin)', { secured: true, params: [pathId()], status: '204' }),
    },
    '/api/matches/{id}/result': {
      put: op('Matches', 'Внести результат по партиям (admin)', { secured: true, params: [pathId()], body: ref('Result'), schema: ref('Match') }),
      delete: op('Matches', 'Сбросить результат (admin)', { secured: true, params: [pathId()], schema: ref('Match') }),
    },

    '/api/venues': {
      get: op('Venues', 'Список залов', { schema: arrayOf('Venue') }),
      post: op('Venues', 'Создать зал (admin)', { secured: true, body: ref('VenueInput'), status: '201', schema: ref('Venue') }),
    },
    '/api/venues/{id}': {
      put: op('Venues', 'Изменить зал (admin)', { secured: true, params: [pathId()], body: ref('VenueInput'), schema: ref('Venue') }),
      delete: op('Venues', 'Удалить зал (admin)', { secured: true, params: [pathId()], status: '204' }),
    },

    '/api/news': {
      get: op('News', 'Лента новостей', { params: [query('limit'), query('offset')], schema: arrayOf('News') }),
      post: op('News', 'Опубликовать новость (admin)', { secured: true, body: ref('NewsInput'), status: '201', schema: ref('News') }),
    },
    '/api/news/{id}': {
      get: op('News', 'Новость', { params: [pathId()], schema: ref('News') }),
      put: op('News', 'Изменить новость (admin)', { secured: true, params: [pathId()], body: ref('NewsInput'), schema: ref('News') }),
      delete: op('News', 'Удалить новость (admin)', { secured: true, params: [pathId()], status: '204' }),
    },
  },
};

export default spec;
