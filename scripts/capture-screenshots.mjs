import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const baseUrl = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4200';
const hashRouting = process.env.E2E_HASH === '1';
const email = process.env.E2E_EMAIL ?? 'finance@finance.local';
const password = process.env.E2E_PASSWORD ?? 'DemoPass123!';
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'screenshots');

const target = (path) => (hashRouting ? `${baseUrl}#${path}` : `${baseUrl}${path}`);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function capture(page, file) {
  await page.screenshot({ path: join(outDir, file) });
  console.log('captured', file);
}

await mkdir(outDir, { recursive: true });

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
const browser = await chromium.launch(executablePath ? { executablePath } : {});

async function login(page) {
  await page.goto(target('/login'));
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill(password);
  await page.getByRole('button', { name: 'Войти' }).click();
  await page.getByTestId('stat-cards').waitFor();
}

const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
});
const page = await context.newPage();

await page.goto(target('/login'));
await page.getByTestId('login-email').waitFor();
await capture(page, 'login.png');
await login(page);

await page.waitForSelector('fd-bar-chart svg rect');
await page.waitForSelector('fd-line-chart svg path');
await wait(2800);
await capture(page, 'dashboard.png');

await page.goto(target('/goals'));
await page.getByTestId('goals-grid').waitFor();
await wait(500);
await capture(page, 'goals.png');

await page.goto(target('/analytics/cashflow'));
await page.getByTestId('cashflow-chart').waitFor();
await page.waitForSelector('fd-bar-chart svg rect');
await wait(500);
await capture(page, 'analytics-cashflow.png');

await page.goto(target('/analytics/categories'));
await page.getByTestId('categories-chart').waitFor();
await page.waitForSelector('fd-pie-chart svg path');
await wait(500);
await capture(page, 'analytics-categories.png');

await page.goto(target('/accounts/transactions'));
await page.getByTestId('transactions-table').waitFor();
await wait(500);
await capture(page, 'transactions.png');

await page.getByTestId('open-transfer').click();
await page.getByTestId('transfer-form').waitFor();
await wait(700);
await capture(page, 'transfer-dialog.png');
await page.keyboard.press('Escape');

await page.setViewportSize({ width: 1440, height: 1150 });
await page.goto(target('/markets'));
await page.getByTestId('fx-rates').waitFor();
await page.getByTestId('fx-correlation').locator('tbody td').first().waitFor();
await wait(3500);
await capture(page, 'markets.png');

await page.evaluate(() => localStorage.setItem('fd.theme', 'dark'));
await page.reload();
await page.getByTestId('fx-rates').waitFor();
await page.getByTestId('fx-correlation').locator('tbody td').first().waitFor();
await wait(2500);
await capture(page, 'markets-dark.png');

await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(target('/dashboard'));
await page.getByTestId('stat-cards').waitFor();
await page.waitForSelector('fd-line-chart svg path');
await wait(500);
await capture(page, 'dashboard-dark.png');

const mobileContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
  isMobile: true,
  hasTouch: true,
});
const mobilePage = await mobileContext.newPage();
await mobilePage.goto(target('/login'));
await mobilePage.getByTestId('login-email').waitFor();
await login(mobilePage);
await mobilePage.waitForSelector('fd-bar-chart svg rect');
await wait(2800);
await capture(mobilePage, 'dashboard-mobile.png');

await mobilePage.goto(target('/accounts/transactions'));
await mobilePage.getByTestId('transactions-table').waitFor();
await wait(700);
await capture(mobilePage, 'transactions-mobile.png');

await mobilePage.goto(target('/markets'));
await mobilePage.getByTestId('fx-rates').waitFor();
await mobilePage.waitForTimeout(2500);
await capture(mobilePage, 'markets-mobile.png');

await browser.close();
