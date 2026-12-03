# ЛВЛ — backend

## Запуск
1. Создайте БД и загрузите схему:
   ```
   createdb -U postgres lvl
   psql -U postgres -d lvl -f db/schema.sql
   ```
2. `cp .env.example .env` и заполните `JWT_SECRET` (и пароль в `DATABASE_URL`).
3. `npm install`
4. `npm run seed` — проставит пароли тестовым пользователям.
5. `npm run dev` — API на http://localhost:3000

## Проверка
```
curl http://localhost:3000/api/health
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@lvl.local","password":"admin12345"}'
```

## API (часть 2)
Токен передаётся в заголовке `Authorization: Bearer <token>`.

| Метод и путь | Доступ | Описание |
|---|---|---|
| POST /api/auth/register, /login · GET /api/auth/me | все / user | Регистрация, вход, профиль |
| PATCH /api/users/me | user | Изменить своё имя и телефон |
| GET /api/users · PATCH /api/users/:id/role · DELETE /api/users/:id | admin | Управление пользователями |
| GET /api/teams · GET /api/teams/:id | все | Команды и составы |
| POST /api/teams | user | Создать команду (становится капитаном) |
| PUT, DELETE /api/teams/:id | капитан, admin | Переименовать, удалить |
| POST, PATCH, DELETE /api/teams/:id/members[/:userId] | капитан, admin | Состав: добавить по email, номер и амплуа, удалить |
| GET /api/seasons · /:id · /:id/standings · /:id/teams | все | Сезоны, турнирная таблица, участники |
| POST, PUT, DELETE /api/seasons[/:id] | admin | Управление сезонами |
| POST /api/seasons/:id/teams | капитан | Заявка команды на сезон |
| PATCH /api/seasons/:id/teams/:teamId | admin | Одобрить или отклонить заявку |
| GET /api/matches?seasonId&teamId&status&from&to · /:id | все | Расписание и результаты |
| POST, PUT, DELETE /api/matches[/:id] | admin | Управление матчами |
| PUT, DELETE /api/matches/:id/result | admin | Внести или сбросить результат по партиям |
| GET /api/venues · POST, PUT, DELETE /api/venues[/:id] | все / admin | Залы |
| GET /api/news[/:id] · POST, PUT, DELETE /api/news[/:id] | все / admin | Новости |

Пример результата матча: `PUT /api/matches/4/result` с телом
`{"sets":[{"home":25,"away":20},{"home":25,"away":22},{"home":25,"away":18}]}`

## Документация и тесты (часть 3)
- Swagger UI: http://localhost:3000/api/docs, спецификация: `/api/openapi.json`.
- `npm test` — автотесты (Jest + Supertest). База данных подменяется заглушкой, PostgreSQL для тестов не нужен.
- Описание мер безопасности: `docs/SECURITY.md`.
