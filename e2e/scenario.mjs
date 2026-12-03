// E2E-сценарий: проходит путь пользователя и администратора в настоящем браузере
// и сохраняет скриншоты в docs/screenshots.
// Перед запуском: backend (порт 3000) и frontend (порт 5173) запущены, база заполнена seed-данными.
// Запуск: npm run e2e   (используется установленный в Windows браузер Microsoft Edge)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const API = process.env.API_URL || 'http://127.0.0.1:3000';
const OUT = new URL('../docs/screenshots/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('dialog', (d) => d.accept());

let step = 0;
const results = [];
async function check(name, fn) {
  step += 1;
  try {
    await fn();
    results.push(`OK   ${step}. ${name}`);
  } catch (err) {
    results.push(`FAIL ${step}. ${name}: ${err.message.split('\n')[0]}`);
  }
}
const shot = async (file) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: fileURLToPath(new URL(file, OUT)), fullPage: true });
};
const login = async (email, password) => {
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Пароль').fill(password);
  await page.getByRole('button', { name: 'Войти' }).click();
};
const logout = () => page.getByRole('button', { name: 'Выйти' }).click();

// Перед повторным запуском базу нужно пересоздать (schema.sql + seed), иначе email будет занят.
const email = 'smirnov@mail.ru';

await check('Гость открывает главную страницу', async () => {
  await page.goto(BASE);
  await page.getByText('ЛВЛ').first().waitFor();
  await shot('01-home.png');
});

await check('Гость видит расписание и турнирную таблицу', async () => {
  await page.goto(`${BASE}/schedule`);
  await page.locator('.card.match').first().waitFor();
  await shot('02-schedule.png');
  await page.goto(`${BASE}/standings`);
  await page.getByText('Ястребы').first().waitFor();
  await shot('03-standings.png');
});

await check('Гость не попадает в админ-панель (редирект на вход)', async () => {
  await page.goto(`${BASE}/admin`);
  await page.waitForURL('**/login');
});

await check('Неверный пароль — сообщение об ошибке', async () => {
  await login('admin@lvl.local', 'wrong-password');
  await page.getByText('Неверный email или пароль').waitFor();
  await shot('04-login-error.png');
});

await check('Регистрация нового пользователя', async () => {
  await page.goto(`${BASE}/register`);
  await page.getByLabel('Имя и фамилия').fill('Смирнов Павел');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Телефон').fill('+7 900 123-45-67');
  await page.getByLabel('Пароль').fill('password123');
  await shot('05-register.png');
  await page.getByRole('button', { name: 'Создать аккаунт' }).click();
  await page.waitForURL('**/profile');
  await page.getByText('Личный кабинет').waitFor();
  await shot('06-profile.png');
});

await check('Пользователь создаёт команду (CREATE)', async () => {
  await page.getByLabel('Название').fill('Буревестник');
  await page.getByRole('button', { name: 'Создать' }).click();
  await page.getByText('Моя команда: Буревестник').waitFor();
});

await check('Капитан добавляет игрока в состав', async () => {
  await page.getByPlaceholder('Email игрока').fill('kuznets@lvl.local');
  await page.getByPlaceholder('№').fill('12');
  await page.getByRole('button', { name: 'Добавить' }).click();
  await page.getByText('Игрок добавлен').waitFor();
});

await check('Капитан подаёт заявку на сезон', async () => {
  await page.getByRole('button', { name: 'Подать заявку' }).click();
  await page.getByText('Заявка подана').waitFor();
  await shot('07-team.png');
});

await check('Обычный пользователь не видит админ-панель', async () => {
  await page.goto(`${BASE}/admin`);
  await page.getByText('Недостаточно прав').waitFor();
  await logout();
});

await check('Вход администратора', async () => {
  await login('admin@lvl.local', 'admin12345');
  await page.getByRole('link', { name: 'Админ-панель' }).waitFor();
});

await check('Администратор одобряет заявку (UPDATE)', async () => {
  await page.goto(`${BASE}/admin`);
  const row = page.getByRole('row', { name: /Буревестник/ });
  await row.getByRole('button', { name: 'Одобрить' }).click();
  await row.getByText('одобрен').waitFor();
  await shot('08-admin-applications.png');
});

await check('Администратор вносит результат матча', async () => {
  await page.getByRole('button', { name: 'Матчи и результаты' }).click();
  const card = page.locator('.card.match').filter({ hasText: 'Грозовые' }).filter({ hasText: 'Метеор' });
  await card.getByPlaceholder('Счёт по партиям').fill('25:20, 23:25, 25:21, 25:19');
  await card.getByRole('button', { name: 'Сохранить результат' }).click();
  await page.getByText('Результат сохранён').waitFor();
  await shot('09-admin-matches.png');
});

await check('Таблица пересчитана после результата', async () => {
  await page.goto(`${BASE}/standings`);
  await page.getByRole('row', { name: /Грозовые/ }).waitFor();
  await shot('10-standings-updated.png');
});

await check('Администратор управляет пользователями', async () => {
  await page.goto(`${BASE}/admin`);
  await page.getByRole('button', { name: 'Пользователи' }).click();
  await page.getByText(email).waitFor();
  await shot('11-admin-users.png');
});

// Пользователь — капитан команды, внешний ключ teams.captain_id (ON DELETE RESTRICT) не даёт его удалить.
await check('Нельзя удалить пользователя-капитана (целостность данных)', async () => {
  const row = page.getByRole('row', { name: new RegExp(email) });
  await row.getByRole('button', { name: 'удалить' }).click();
  await page.getByText('сначала удалите команду').waitFor();
  await shot('15-admin-delete-captain.png');
});

await check('Страница команд и карточка команды', async () => {
  await page.goto(`${BASE}/teams`);
  await page.getByText('Ястребы').first().click();
  await page.getByText('Иванов Алексей').first().waitFor();
  await shot('12-team-detail.png');
});

await check('Документация API (Swagger UI)', async () => {
  await page.goto(`${API}/api/docs`);
  await page.getByText('ЛВЛ — API').first().waitFor();
  await shot('13-swagger.png');
});

await check('Мобильная версия', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/standings`);
  await page.getByText('Ястребы').first().waitFor();
  await shot('14-mobile.png');
});

await browser.close();
console.log(results.join('\n'));
const failed = results.filter((r) => r.startsWith('FAIL')).length;
console.log(`\nИтого: ${results.length - failed} из ${results.length} шагов пройдено`);
process.exit(failed ? 1 : 0);
