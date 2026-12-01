import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const baseUrl = process.env.E2E_BASE_URL ?? 'http://localhost:4200';
const email = process.env.E2E_EMAIL ?? 'finance@finance.local';
const password = process.env.E2E_PASSWORD ?? 'DemoPass123!';
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'screenshots');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function capture(page, file) {
  await page.screenshot({ path: join(outDir, file) });
  console.log('captured', file);
}

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
});
const page = await context.newPage();

await page.goto(`${baseUrl}/login`);
await page.getByTestId('login-email').fill(email);
await page.getByTestId('login-password').fill(password);
await page.getByRole('button', { name: 'Войти' }).click();
await page.getByTestId('stat-cards').waitFor();

await page.waitForSelector('fd-bar-chart svg path');
await page.waitForSelector('fd-line-chart svg path');
await wait(500);
await capture(page, 'dashboard.png');

await page.goto(`${baseUrl}/analytics/cashflow`);
await page.getByTestId('cashflow-chart').waitFor();
await page.waitForSelector('fd-bar-chart svg path');
await wait(500);
await capture(page, 'analytics-cashflow.png');

await page.goto(`${baseUrl}/analytics/categories`);
await page.getByTestId('categories-chart').waitFor();
await page.waitForSelector('fd-pie-chart svg path');
await wait(500);
await capture(page, 'analytics-categories.png');

await page.goto(`${baseUrl}/accounts/transactions`);
await page.getByTestId('transactions-table').waitFor();
await wait(500);
await capture(page, 'transactions.png');

await page.getByTestId('open-transfer').click();
await page.getByTestId('transfer-form').waitFor();
await wait(700);
await capture(page, 'transfer-dialog.png');
await page.keyboard.press('Escape');

await page.addInitScript(() => localStorage.setItem('fd.theme', 'dark'));
await page.goto(`${baseUrl}/dashboard`);
await page.getByTestId('stat-cards').waitFor();
await page.waitForSelector('fd-line-chart svg path');
await wait(500);
await capture(page, 'dashboard-dark.png');

await browser.close();
