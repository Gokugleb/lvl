// Рисует диаграммы для отчёта (Mermaid) и сохраняет PNG в docs/diagrams.
// Запуск: node diagrams.mjs   (нужен интернет — Mermaid грузится с CDN)
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = new URL('../docs/diagrams/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const diagrams = {
  'er-diagram': `erDiagram
    users ||--o{ teams : "капитан"
    users ||--o{ team_members : "игрок"
    teams ||--o{ team_members : "состав"
    teams ||--o{ season_teams : "заявка"
    seasons ||--o{ season_teams : "участники"
    seasons ||--o{ matches : "матчи сезона"
    teams ||--o{ matches : "хозяева / гости"
    venues |o--o{ matches : "зал"
    matches ||--o{ match_sets : "партии"
    users |o--o{ news : "автор"
    users {
      SERIAL id PK
      VARCHAR email UK "NOT NULL"
      VARCHAR password_hash "NOT NULL"
      VARCHAR full_name "NOT NULL"
      VARCHAR phone
      VARCHAR role "player | admin"
      TIMESTAMP created_at
    }
    teams {
      SERIAL id PK
      VARCHAR name UK "NOT NULL"
      INTEGER captain_id FK "RESTRICT"
      TIMESTAMP created_at
    }
    team_members {
      INTEGER team_id PK,FK
      INTEGER user_id PK,FK
      SMALLINT jersey_number "1..99"
      VARCHAR position
      TIMESTAMP joined_at
    }
    seasons {
      SERIAL id PK
      VARCHAR name UK
      DATE start_date
      DATE end_date
      VARCHAR status "planned | active | finished"
    }
    season_teams {
      INTEGER season_id PK,FK
      INTEGER team_id PK,FK
      VARCHAR status "pending | approved | rejected"
    }
    venues {
      SERIAL id PK
      VARCHAR name
      VARCHAR address
    }
    matches {
      SERIAL id PK
      INTEGER season_id FK
      INTEGER home_team_id FK
      INTEGER away_team_id FK
      INTEGER venue_id FK "SET NULL"
      TIMESTAMP scheduled_at
      VARCHAR status "scheduled | finished | cancelled"
    }
    match_sets {
      INTEGER match_id PK,FK
      SMALLINT set_number PK "1..5"
      SMALLINT home_points
      SMALLINT away_points
    }
    news {
      SERIAL id PK
      VARCHAR title
      TEXT body
      INTEGER author_id FK "SET NULL"
      TIMESTAMP published_at
    }`,

  architecture: `flowchart LR
    B["Браузер<br/>SPA: React + React Router"] -- "HTTP, JSON<br/>Authorization: Bearer JWT" --> V["Vite dev-сервер<br/>прокси /api"]
    V --> E["Express API<br/>helmet, cors, rate-limit"]
    E --> M["middleware/auth.js<br/>проверка JWT и роли"]
    M --> R["routes/*.js<br/>auth, users, teams, seasons,<br/>matches, venues, news"]
    R --> U["utils/<br/>validate, matchResult,<br/>permissions"]
    R --> D["db.js<br/>пул соединений pg,<br/>транзакции"]
    D --> P[("PostgreSQL<br/>таблицы + представления<br/>match_results, standings")]
    E --> S["Swagger UI<br/>/api/docs"]`,

  'use-cases': `flowchart LR
    subgraph G["Гость"]
      direction TB
      g1["Просмотр расписания<br/>и результатов"] ~~~ g2["Просмотр турнирной таблицы"] ~~~ g3["Просмотр команд и составов"] ~~~ g4["Регистрация и вход"]
    end
    subgraph P["Игрок = гость +"]
      direction TB
      p1["Редактирование профиля"] ~~~ p2["Создание команды<br/>(становится капитаном)"]
    end
    subgraph C["Капитан = игрок +"]
      direction TB
      c1["Управление составом:<br/>добавить, номер, амплуа, убрать"] ~~~ c2["Заявка команды на сезон"] ~~~ c3["Переименование<br/>и удаление команды"]
    end
    subgraph A["Администратор = игрок +"]
      direction TB
      a1["Одобрение и отклонение заявок"] ~~~ a2["Создание матчей,<br/>ввод и сброс результатов"] ~~~ a3["Сезоны, залы, новости"] ~~~ a4["Пользователи: роли, удаление"]
    end
    G ~~~ P ~~~ C ~~~ A`,
};

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 2 });
for (const [name, code] of Object.entries(diagrams)) {
  writeFileSync(fileURLToPath(new URL(`${name}.mmd`, OUT)), code);
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#fff">
    <pre class="mermaid">${code}</pre>
    <script src="https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js"></script>
    <script>mermaid.initialize({ startOnLoad: true, theme: 'neutral', er: { useMaxWidth: false }, flowchart: { useMaxWidth: false } });</script>
  </body></html>`);
  const svg = page.locator('pre.mermaid svg');
  await svg.waitFor({ timeout: 20000 });
  await svg.screenshot({ path: fileURLToPath(new URL(`${name}.png`, OUT)) });
  console.log('готово:', name);
}
await browser.close();
