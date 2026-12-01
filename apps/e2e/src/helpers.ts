import { expect, type Page } from '@playwright/test';

export async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill(password);
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page.getByTestId('stat-cards')).toBeVisible({ timeout: 20_000 });
}

export async function selectOption(page: Page, testId: string, optionText: string): Promise<void> {
  await page.getByTestId(testId).click();
  await page.locator('.p-select-option, [role="option"]').filter({ hasText: optionText }).first().click();
}
