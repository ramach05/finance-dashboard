import { expect, test } from '@playwright/test';
import { login, selectOption } from './helpers';

const routes = [
  '/dashboard',
  '/analytics/cashflow',
  '/analytics/categories',
  '/accounts/transactions',
  '/accounts/accounts',
  '/goals',
];

test.beforeEach(async ({ page }) => {
  await login(page, 'finance@finance.local', 'DemoPass123!');
});

test('no horizontal overflow at every breakpoint', async ({ page }) => {
  test.setTimeout(180_000);
  const overflowAt = async (width: number): Promise<string[]> => {
    await page.setViewportSize({ width, height: 900 });
    const problems: string[] = [];
    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (overflow > 1) {
        problems.push(`${route} at ${width}: ${overflow}px`);
      }
    }
    return problems;
  };

  const problems: string[] = [];
  for (const width of [360, 390, 768, 1280, 1920]) {
    problems.push(...(await overflowAt(width)));
  }
  expect(problems).toEqual([]);
});

test('dashboard keeps four KPI columns on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/dashboard');
  const grid = page.getByTestId('stat-cards');
  await expect(grid).toBeVisible();
  const columns = await grid.evaluate(
    (element) => getComputedStyle(element).gridTemplateColumns.split(' ').length,
  );
  expect(columns).toBe(4);
});

test('every route sets its own document title', async ({ page }) => {
  const expected: Array<[string, RegExp]> = [
    ['/dashboard', /Обзор/],
    ['/goals', /Цели/],
    ['/analytics/cashflow', /Движение средств/],
    ['/analytics/categories', /Структура трат/],
    ['/accounts/transactions', /Операции/],
    ['/accounts/accounts', /Счета/],
    ['/markets', /Валюты/],
  ];
  for (const [route, pattern] of expected) {
    await page.goto(route);
    await expect.poll(() => page.title()).toMatch(pattern);
  }
});

test('markets page renders rates, correlation and candles from the snapshot', async ({ page }) => {
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (/cbr-xml-daily\.ru|cdn\.jsdelivr\.net|api\.coingecko\.com/.test(url)) {
      return route.abort();
    }
    return route.continue();
  });
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/markets');

  await expect(page.getByTestId('fx-rates').locator('article')).toHaveCount(8);
  await expect(page.getByTestId('fx-correlation').locator('tbody td')).toHaveCount(64);
  await expect(page.getByTestId('fx-candles').locator('svg rect')).not.toHaveCount(0);
  await expect(page.getByTestId('fx-result')).toContainText('RUB');
  await expect(page.getByTestId('fx-source-badge')).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('mobile menu opens, navigates and closes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Открыть меню' }).click();
  const menu = page.locator('#fd-mobile-menu');
  await expect(menu).toBeVisible();
  await menu.getByRole('link', { name: 'Аналитика' }).click();
  await expect(page).toHaveURL(/\/analytics\/cashflow/);
  await expect(menu).toBeHidden();
});

test('dark theme applies on login and survives reload', async ({ page }) => {
  await page.locator('aside').getByRole('button', { name: 'Выйти' }).click();
  await page.waitForURL(/\/login/);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);

  await page.getByTestId('login-email').fill('finance@finance.local');
  await page.getByTestId('login-password').fill('DemoPass123!');
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page.getByTestId('stat-cards')).toBeVisible();

  await page.locator('aside').getByRole('button', { name: /Включить светлую тему/ }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
});

test('viewer role has no write actions', async ({ page }) => {
  await page.locator('aside').getByRole('button', { name: 'Выйти' }).click();
  await page.waitForURL(/\/login/);
  await login(page, 'viewer@finance.local', 'DemoPass123!');
  await page.goto('/accounts/transactions');
  await expect(page.getByTestId('transactions-table')).toBeVisible();
  await expect(page.getByTestId('open-add')).toHaveCount(0);
  await expect(page.getByTestId('open-transfer')).toHaveCount(0);
});

test('transaction form updates categories with the type', async ({ page }) => {
  await page.goto('/accounts/transactions');
  await page.getByTestId('open-add').click();
  await expect(page.getByTestId('transaction-form')).toBeVisible();

  await selectOption(page, 'form-type', 'Доход');
  await page.getByTestId('form-category').click();
  await expect(page.getByRole('option', { name: 'Фриланс' })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Продукты' })).toHaveCount(0);
});

test('filters live in the URL and survive reload', async ({ page }) => {
  await page.goto('/accounts/transactions');
  await selectOption(page, 'filter-type', 'Перевод');
  await expect(page).toHaveURL(/type=TRANSFER/);
  await page.reload();
  await expect(page.getByTestId('filter-type')).toContainText('Перевод');
  await expect(page.getByTestId('filter-reset')).toBeVisible();
});

test('ultra-wide screens keep the shell and login in a centered frame', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 3840, height: 1600 });
  await page.locator('aside').getByRole('button', { name: 'Выйти' }).click();
  await page.waitForURL(/\/login/);

  const card = page.locator('main .fd-panel').first();
  await expect(card).toBeVisible();
  const cardBox = await card.boundingBox();
  expect(cardBox?.width ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(500);

  await login(page, 'finance@finance.local', 'DemoPass123!');
  await page.goto('/dashboard');
  await expect(page.getByTestId('stat-cards')).toBeVisible();
  await expect(page.locator('aside')).toBeVisible();
  const metrics = await page.evaluate(() => {
    const aside = document.querySelector('aside')?.getBoundingClientRect();
    const main = document.querySelector('main')?.getBoundingClientRect();
    return {
      asideX: aside?.x ?? 0,
      asideWidth: aside?.width ?? 0,
      mainX: main?.x ?? 0,
      mainWidth: main?.width ?? 0,
    };
  });
  expect(metrics.asideX).toBeGreaterThan(200);
  expect(metrics.mainWidth).toBeLessThanOrEqual(1600);
  expect(metrics.mainX - (metrics.asideX + metrics.asideWidth)).toBeLessThanOrEqual(48);
});

test('dark theme keeps navigation and primary actions readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.goto('/accounts/transactions');
  await expect(page.getByTestId('open-add')).toBeVisible();

  const ratios = await page.evaluate(() => {
    const parse = (value: string): [number, number, number] => {
      const rgb = value.match(/^rgb\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/);
      if (rgb) {
        return [Number(rgb[1] ?? 0), Number(rgb[2] ?? 0), Number(rgb[3] ?? 0)];
      }
      const oklch = value.match(/^oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
      if (!oklch) {
        return [0, 0, 0];
      }
      const lightness = Number(oklch[1] ?? 0);
      const chroma = Number(oklch[2] ?? 0);
      const hue = (Number(oklch[3] ?? 0) * Math.PI) / 180;
      const a = chroma * Math.cos(hue);
      const b = chroma * Math.sin(hue);
      const l = Math.pow(lightness + 0.3963377774 * a + 0.2158037573 * b, 3);
      const m = Math.pow(lightness - 0.1055613458 * a - 0.0638541728 * b, 3);
      const s = Math.pow(lightness - 0.0894841775 * a - 1.291485548 * b, 3);
      const encode = (channel: number): number => {
        const clamped = Math.min(1, Math.max(0, channel));
        return clamped <= 0.0031308
          ? 12.92 * clamped
          : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
      };
      return [
        encode(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) * 255,
        encode(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) * 255,
        encode(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s) * 255,
      ];
    };
    const luminance = (rgb: [number, number, number]): number => {
      const [r, g, b] = rgb.map((channel) => {
        const value = channel / 255;
        return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
      }) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (foreground: string, background: string): number => {
      const first = luminance(parse(foreground));
      const second = luminance(parse(background));
      const lighter = Math.max(first, second);
      const darker = Math.min(first, second);
      return (lighter + 0.05) / (darker + 0.05);
    };
    const measure = (selector: string): number => {
      const element = document.querySelector(selector);
      if (!element) {
        return 0;
      }
      const style = getComputedStyle(element);
      return Math.round(contrast(style.color, style.backgroundColor) * 100) / 100;
    };
    return {
      nav: measure('aside [aria-current="page"]'),
      primary: measure('[data-testid="open-add"] button'),
    };
  });

  expect(ratios.nav).toBeGreaterThanOrEqual(4.5);
  expect(ratios.primary).toBeGreaterThanOrEqual(4.5);
});

test('no console errors through the main flow', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));

  for (const route of routes) {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
  }
  expect(errors).toEqual([]);
});
