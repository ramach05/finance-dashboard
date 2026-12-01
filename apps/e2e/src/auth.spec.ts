import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('login redirects to dashboard and shows stats', async ({ page }) => {
  await login(page, 'finance@finance.local', 'DemoPass123!');

  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByTestId('stat-cards')).toContainText('Общий баланс');
  await expect(page.getByTestId('recent-transactions').locator('tr')).not.toHaveCount(0);
});

test('rejects wrong password', async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('login-email').fill('finance@finance.local');
  await page.getByTestId('login-password').fill('wrong-password');
  await page.getByRole('button', { name: 'Войти' }).click();

  await expect(page.getByTestId('login-error')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});
