# ЛВЛ — система управления любительской волейбольной лигой

Курсовая работа, вариант 6: «Разработка веб‑приложения (SPA) для автоматизации работы компании с возможностью
регистрации и авторизации в системе с использованием реляционной БД, а также реализации внутренней панели
администрирования приложения».

Выполнил: Демьяненко Иван, группа 4-ИСП9-49Вб.

Отчёт (пояснительная записка): [`docs/Отчет_курсовая_Демьяненко.docx`](docs/)

**Пошаговая инструкция по запуску для проверяющего: [ЗАПУСК.md](ЗАПУСК.md)**

## Стек
| Часть | Технологии |
|---|---|
| Клиент | React 18, React Router 6, Vite 5 (SPA) |
| Сервер | Node.js, Express 4, JWT (jsonwebtoken), bcryptjs, helmet, express-rate-limit |
| База данных | PostgreSQL 14+ (проверено на 18) |
| Документация API | OpenAPI 3.0, Swagger UI — `/api/docs`, файл `docs/openapi.json` |
| Тесты | Jest + Supertest (unit и интеграционные), Playwright (E2E) |

## Структура репозитория
```
backend/    REST API (Express) и схема БД db/schema.sql
frontend/   SPA на React
e2e/        E2E-сценарий в браузере, замер времени отклика, генерация диаграмм
docs/       отчёт, ER-диаграмма и другие схемы, скриншоты, openapi.json
```

## Запуск локально
Нужно: Node.js 20+, PostgreSQL 14+.

```bash
# 1. База данных
createdb -U postgres lvl
psql -U postgres -d lvl -f backend/db/schema.sql

# 2. Backend
cd backend
cp .env.example .env        # указать пароль в DATABASE_URL и длинный JWT_SECRET
npm install
npm run seed                # пароли тестовым пользователям
npm run dev                 # http://localhost:3000, Swagger: http://localhost:3000/api/docs

# 3. Frontend (в другом терминале)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

### Переменные окружения (backend/.env)
| Переменная | Назначение | Пример |
|---|---|---|
| `PORT` | порт API | `3000` |
| `DATABASE_URL` | строка подключения к PostgreSQL | `postgres://postgres:пароль@localhost:5432/lvl` |
| `JWT_SECRET` | секрет подписи токенов (не короче 16 символов) | случайная строка |
| `JWT_EXPIRES_IN` | срок жизни токена | `7d` |
| `CORS_ORIGIN` | адрес фронтенда | `http://localhost:5173` |

### Тестовые аккаунты
| Email | Пароль | Роль |
|---|---|---|
| admin@lvl.local | admin12345 | администратор |
| ivanov@lvl.local | player12345 | игрок, капитан команды «Ястребы» |

## Тесты
```bash
cd backend
npm test                                         # unit и API-тесты (БД подменяется заглушкой)

createdb -U postgres lvl_test                    # интеграционные тесты с настоящей БД
TEST_DATABASE_URL=postgres://postgres:пароль@localhost:5432/lvl_test npm test

cd ../e2e && npm install
npm run e2e      # E2E в Microsoft Edge; backend и frontend должны быть запущены, БД — после schema.sql + seed
npm run perf     # время отклика API
```
