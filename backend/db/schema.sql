-- ЛВЛ: система управления любительской волейбольной лигой
-- PostgreSQL 14+
-- Запуск: psql -U postgres -d lvl -f schema.sql

DROP VIEW  IF EXISTS standings;
DROP VIEW  IF EXISTS match_results;
DROP TABLE IF EXISTS news, match_sets, matches, season_teams, team_members,
                     teams, seasons, venues, users CASCADE;

-- ---------- Пользователи ----------
-- Роли в системе: guest (без аккаунта), player, captain, admin.
-- captain не хранится в users: пользователь является капитаном,
-- если на него ссылается teams.captain_id.
CREATE TABLE users (
    id            SERIAL PRIMARY KEY,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name     VARCHAR(150) NOT NULL,
    phone         VARCHAR(30),
    role          VARCHAR(10)  NOT NULL DEFAULT 'player'
                  CHECK (role IN ('player', 'admin')),
    created_at    TIMESTAMP    NOT NULL DEFAULT NOW()
);

-- ---------- Залы ----------
CREATE TABLE venues (
    id      SERIAL PRIMARY KEY,
    name    VARCHAR(150) NOT NULL,
    address VARCHAR(255) NOT NULL
);

-- ---------- Сезоны ----------
CREATE TABLE seasons (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    start_date DATE NOT NULL,
    end_date   DATE NOT NULL,
    status     VARCHAR(10) NOT NULL DEFAULT 'planned'
               CHECK (status IN ('planned', 'active', 'finished')),
    CHECK (end_date > start_date)
);

-- ---------- Команды ----------
CREATE TABLE teams (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    captain_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Состав команды (связь многие-ко-многим: игрок <-> команда)
CREATE TABLE team_members (
    team_id       INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jersey_number SMALLINT CHECK (jersey_number BETWEEN 1 AND 99),
    position      VARCHAR(20)
                  CHECK (position IN ('setter', 'outside', 'middle', 'opposite', 'libero')),
    joined_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (team_id, user_id),
    UNIQUE (team_id, jersey_number)
);

-- Заявка команды на участие в сезоне (связь многие-ко-многим: сезон <-> команда)
CREATE TABLE season_teams (
    season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
    team_id   INTEGER NOT NULL REFERENCES teams(id)   ON DELETE CASCADE,
    status    VARCHAR(10) NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending', 'approved', 'rejected')),
    PRIMARY KEY (season_id, team_id)
);

-- ---------- Матчи ----------
CREATE TABLE matches (
    id           SERIAL PRIMARY KEY,
    season_id    INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
    home_team_id INTEGER NOT NULL REFERENCES teams(id),
    away_team_id INTEGER NOT NULL REFERENCES teams(id),
    venue_id     INTEGER REFERENCES venues(id) ON DELETE SET NULL,
    scheduled_at TIMESTAMP NOT NULL,
    status       VARCHAR(10) NOT NULL DEFAULT 'scheduled'
                 CHECK (status IN ('scheduled', 'finished', 'cancelled')),
    CHECK (home_team_id <> away_team_id)
);

CREATE INDEX idx_matches_season ON matches(season_id, scheduled_at);

-- Счёт по партиям (до 5 партий в матче)
CREATE TABLE match_sets (
    match_id    INTEGER  NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    set_number  SMALLINT NOT NULL CHECK (set_number BETWEEN 1 AND 5),
    home_points SMALLINT NOT NULL CHECK (home_points >= 0),
    away_points SMALLINT NOT NULL CHECK (away_points >= 0),
    PRIMARY KEY (match_id, set_number),
    CHECK (home_points <> away_points)
);

-- ---------- Новости ----------
CREATE TABLE news (
    id           SERIAL PRIMARY KEY,
    title        VARCHAR(200) NOT NULL,
    body         TEXT NOT NULL,
    author_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    published_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- Представления ----------
-- Итог каждого завершённого матча: выигранные партии у хозяев и гостей
CREATE VIEW match_results AS
SELECT m.id AS match_id,
       m.season_id,
       m.home_team_id,
       m.away_team_id,
       COUNT(*) FILTER (WHERE s.home_points > s.away_points) AS home_sets,
       COUNT(*) FILTER (WHERE s.away_points > s.home_points) AS away_sets
FROM matches m
JOIN match_sets s ON s.match_id = m.id
WHERE m.status = 'finished'
GROUP BY m.id;

-- Турнирная таблица.
-- Очки: победа 3:0 или 3:1 -> 3, победа 3:2 -> 2, поражение 2:3 -> 1, иначе 0.
CREATE VIEW standings AS
WITH sides AS (
    SELECT season_id, home_team_id AS team_id,
           home_sets AS sets_for, away_sets AS sets_against
    FROM match_results
    UNION ALL
    SELECT season_id, away_team_id,
           away_sets, home_sets
    FROM match_results
)
SELECT season_id,
       team_id,
       COUNT(*)                                          AS played,
       COUNT(*) FILTER (WHERE sets_for > sets_against)   AS wins,
       COUNT(*) FILTER (WHERE sets_for < sets_against)   AS losses,
       SUM(sets_for)                                     AS sets_won,
       SUM(sets_against)                                 AS sets_lost,
       SUM(CASE
             WHEN sets_for = 3 AND sets_against <= 1 THEN 3
             WHEN sets_for = 3 AND sets_against = 2  THEN 2
             WHEN sets_for = 2 AND sets_against = 3  THEN 1
             ELSE 0
           END)                                          AS points
FROM sides
GROUP BY season_id, team_id;

-- ---------- Тестовые данные ----------
-- ВАЖНО: password_hash ниже — заглушка. Реальные пользователи
-- создаются скриптом seed.js (bcrypt), он появится на этапе backend.
INSERT INTO users (email, password_hash, full_name, phone, role) VALUES
 ('admin@lvl.local',   'REPLACE_WITH_BCRYPT_HASH', 'Администратор лиги', NULL, 'admin'),
 ('ivanov@lvl.local',  'REPLACE_WITH_BCRYPT_HASH', 'Иванов Алексей',    NULL, 'player'),
 ('petrov@lvl.local',  'REPLACE_WITH_BCRYPT_HASH', 'Петров Дмитрий',    NULL, 'player'),
 ('sidorov@lvl.local', 'REPLACE_WITH_BCRYPT_HASH', 'Сидоров Максим',    NULL, 'player'),
 ('kuznets@lvl.local', 'REPLACE_WITH_BCRYPT_HASH', 'Кузнецов Игорь',    NULL, 'player');

INSERT INTO venues (name, address) VALUES
 ('Спортзал «Центральный»', 'ул. Спортивная, 1'),
 ('Школа №15',              'ул. Школьная, 15');

INSERT INTO seasons (name, start_date, end_date, status) VALUES
 ('Осень 2026', '2026-09-15', '2026-12-20', 'active');

INSERT INTO teams (name, captain_id) VALUES
 ('Ястребы', 2),
 ('Грозовые', 3),
 ('Атланты', 4),
 ('Метеор',  5);

INSERT INTO team_members (team_id, user_id, jersey_number, position) VALUES
 (1, 2, 7,  'setter'),
 (2, 3, 10, 'outside'),
 (3, 4, 5,  'middle'),
 (4, 5, 1,  'libero');

INSERT INTO season_teams (season_id, team_id, status) VALUES
 (1, 1, 'approved'), (1, 2, 'approved'), (1, 3, 'approved'), (1, 4, 'approved');

INSERT INTO matches (season_id, home_team_id, away_team_id, venue_id, scheduled_at, status) VALUES
 (1, 1, 2, 1, '2026-10-05 19:00', 'finished'),
 (1, 3, 4, 2, '2026-10-06 20:00', 'finished'),
 (1, 1, 3, 1, '2026-11-10 19:00', 'finished'),
 (1, 2, 4, 2, '2026-12-03 19:00', 'scheduled');

INSERT INTO match_sets (match_id, set_number, home_points, away_points) VALUES
 (1, 1, 25, 20), (1, 2, 25, 22), (1, 3, 25, 18),
 (2, 1, 22, 25), (2, 2, 25, 23), (2, 3, 20, 25), (2, 4, 18, 25),
 (3, 1, 25, 23), (3, 2, 21, 25), (3, 3, 25, 19), (3, 4, 23, 25), (3, 5, 15, 12);

INSERT INTO news (title, body, author_id) VALUES
 ('Старт осеннего сезона', 'Открыта регистрация команд на сезон «Осень 2026».', 1);
