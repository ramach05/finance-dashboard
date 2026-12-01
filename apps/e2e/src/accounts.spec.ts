import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

async function selectAccount(page: Page, testId: string, name: string): Promise<void> {
  await page.getByTestId(testId).click();
  await page.locator('.p-select-option').filter({ hasText: name }).first().click();
}

test.beforeEach(async ({ page }) => {
  await login(page, 'finance@finance.local', 'DemoPass123!');
});

test('dashboard renders charts and category breakdown', async ({ page }) => {
  await expect(page.locator('fd-bar-chart svg')).toBeVisible();
  await expect(page.locator('fd-line-chart svg')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Траты месяца по категориям' })).toBeVisible();
});

test('goals page lists savings goals', async ({ page }) => {
  await page.goto('/goals');

  await expect(page.getByTestId('goals-grid')).toBeVisible();
  await expect(page.getByTestId('goals-grid').locator('article').first()).toContainText('%');
});

test('analytics remote loads inside the shell', async ({ page }) => {
  await page.getByRole('link', { name: 'Аналитика' }).click();

  await expect(page).toHaveURL(/\/analytics\/cashflow/);
  await expect(page.getByTestId('cashflow-chart')).toBeVisible();
  await expect(page.getByTestId('networth-chart')).toBeVisible();

  await page.getByTestId('range-select').click();
  await page.locator('.p-select-option').filter({ hasText: '3 месяца' }).first().click();
  await expect(page.getByRole('heading', { name: 'Доходы и расходы, 3 мес.' })).toBeVisible();
});

test('categories remote renders pie chart', async ({ page }) => {
  await page.goto('/analytics/categories');

  await expect(page.getByTestId('categories-chart')).toBeVisible();
  await expect(page.getByTestId('categories-list').locator('li').first()).toBeVisible();
});

test('accounts remote lists transactions and supports transfer', async ({ page }) => {
  await page.getByRole('link', { name: 'Счета и операции' }).click();

  await expect(page).toHaveURL(/\/accounts\/transactions/);
  await expect(page.getByTestId('transactions-table')).toBeVisible();
  expect(await page.locator('[data-testid="transactions-table"] tbody tr').count()).toBeGreaterThan(0);

  await page.getByTestId('open-transfer').click();
  await expect(page.getByTestId('transfer-form')).toBeVisible();

  await selectAccount(page, 'transfer-from', 'Расчетный счет');
  await selectAccount(page, 'transfer-to', 'Накопительный счет');
  await page.getByTestId('transfer-amount').fill('250,50');
  await page.getByTestId('transfer-description').fill('Перевод из e2e');
  await page.getByTestId('transfer-submit').click();

  await expect(page.getByTestId('transactions-table')).toContainText('Перевод из e2e', { timeout: 20_000 });
});

test('transactions can be filtered by type', async ({ page }) => {
  await page.goto('/accounts/transactions');

  await page.getByTestId('filter-type').click();
  await page.locator('.p-select-option').filter({ hasText: 'Доход' }).first().click();

  await expect(page.getByTestId('filter-reset')).toBeVisible();
  await expect(page.getByTestId('transactions-table')).toBeVisible();

  await page.getByTestId('filter-reset').click();
  await expect(page.getByTestId('filter-reset')).toBeHidden();
});
