import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const baseUrl = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4200';
const hashRouting = process.env.E2E_HASH === '1';
const email = process.env.E2E_EMAIL ?? 'finance@finance.local';
const password = process.env.E2E_PASSWORD ?? 'DemoPass123!';
const ffmpeg = process.env.FFMPEG ?? 'ffmpeg';

const target = (path) => (hashRouting ? `${baseUrl}#${path}` : `${baseUrl}${path}`);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.status !== 0) {
    throw new Error(`${command} exited with ${result.status}`);
  }
}

async function convert(videoPath) {
  const gif = join(root, 'docs', 'demo.gif');
  const mp4 = join(root, 'docs', 'demo.mp4');
  const dir = join(root, 'docs');
  await mkdir(dir, { recursive: true });

  const seek = ['-ss', '0.2'];
  run(ffmpeg, [
    '-y',
    ...seek,
    '-i',
    videoPath,
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '24',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    '-an',
    mp4,
  ]);

  const encodeGif = async (fps, width, colors, file) => {
    const filter =
      `fps=${fps},scale=${width}:-1:flags=lanczos,split[a][b];` +
      `[a]palettegen=max_colors=${colors}[p];` +
      `[b][p]paletteuse=dither=none`;
    run(ffmpeg, ['-y', ...seek, '-i', videoPath, '-vf', filter, '-loop', '0', file]);
    return (await stat(file)).size;
  };

  let size = await encodeGif(12, 820, 128, gif);
  if (size > 4 * 1024 * 1024) {
    size = await encodeGif(10, 780, 96, gif);
  }
  const mp4Size = (await stat(mp4)).size;
  console.log(`demo.gif ${(size / 1024 / 1024).toFixed(2)} MB`);
  console.log(`demo.mp4 ${(mp4Size / 1024 / 1024).toFixed(2)} MB`);
}

function overlay() {
  const style = document.createElement('style');
  style.textContent = `
    #fd-demo-cursor {
      position: fixed;
      left: 0;
      top: 0;
      width: 18px;
      height: 18px;
      margin: -9px 0 0 -9px;
      border: 2px solid #ffffff;
      border-radius: 999px;
      background: rgba(79, 70, 229, 0.85);
      box-shadow: 0 2px 12px rgba(15, 23, 42, 0.45);
      pointer-events: none;
      opacity: 0;
      z-index: 2147483647;
      transition: transform 80ms linear;
    }
    #fd-demo-caption {
      position: fixed;
      left: 50%;
      bottom: 22px;
      transform: translateX(-50%);
      max-width: 80vw;
      padding: 9px 16px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.88);
      color: #f8fafc;
      font: 500 14px/1.3 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      letter-spacing: 0.01em;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.35);
      pointer-events: none;
      opacity: 0;
      transition: opacity 180ms ease;
      z-index: 2147483647;
      white-space: nowrap;
    }
    #fd-demo-caption.is-visible { opacity: 1; }
    .fd-demo-ripple {
      position: fixed;
      width: 18px;
      height: 18px;
      margin: -9px 0 0 -9px;
      border: 2px solid #6366f1;
      border-radius: 999px;
      pointer-events: none;
      z-index: 2147483646;
      animation: fd-demo-ripple 520ms ease-out forwards;
    }
    @keyframes fd-demo-ripple {
      from { transform: scale(0.6); opacity: 0.9; }
      to { transform: scale(3.2); opacity: 0; }
    }
  `;

  const start = () => {
    document.head.append(style);
    const cursor = document.createElement('div');
    cursor.id = 'fd-demo-cursor';
    const caption = document.createElement('div');
    caption.id = 'fd-demo-caption';
    document.body.append(cursor, caption);

    document.addEventListener('mousemove', (event) => {
      cursor.style.opacity = '1';
      cursor.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    });

    document.addEventListener('pointerdown', (event) => {
      const ripple = document.createElement('div');
      ripple.className = 'fd-demo-ripple';
      ripple.style.left = `${event.clientX}px`;
      ripple.style.top = `${event.clientY}px`;
      document.body.append(ripple);
      setTimeout(() => ripple.remove(), 560);
    });

    window.__fdCaption = (text) => {
      if (!text) {
        caption.classList.remove('is-visible');
        return;
      }
      caption.textContent = text;
      caption.classList.add('is-visible');
    };
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
}

const contextDir = await mkdtemp(join(tmpdir(), 'fd-demo-'));
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
const browser = await chromium.launch(
  executablePath ? { executablePath, args: ['--hide-scrollbars'] } : { args: ['--hide-scrollbars'] },
);
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
  recordVideo: { dir: contextDir, size: { width: 1280, height: 720 } },
  reducedMotion: 'reduce',
});
const page = await context.newPage();
await page.addInitScript(overlay);

const caption = (text) => page.evaluate((value) => window.__fdCaption?.(value), text);
const scrollTop = () => page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));

async function moveTo(locator) {
  const box = await locator.boundingBox();
  if (!box) {
    return;
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 });
  await pause(220);
}

async function click(locator) {
  await moveTo(locator);
  await locator.click();
}

async function pick(select, option) {
  await click(select);
  await pause(350);
  await page.getByRole('option', { name: option }).first().click();
  await pause(700);
}

await page.goto(target('/login'));
await page.getByTestId('demo-finance').waitFor();
await caption('Вход в демо: роль финансиста');
await pause(600);
await click(page.getByTestId('demo-finance'));
await page.getByTestId('stat-cards').waitFor();
await page.waitForTimeout(1200);

await caption('Обзор: баланс, доходы и активы');
await moveTo(page.getByTestId('stat-cards'));
await pause(900);
await page.mouse.wheel(0, 420);
await pause(1200);
await page.mouse.wheel(0, -420);
await pause(600);

await caption('Темная тема без перезагрузки');
await click(page.getByRole('button', { name: 'Включить темную тему' }));
await pause(1400);

await caption('Аналитика: период и подсказки');
await click(page.locator('aside nav').getByRole('link', { name: 'Аналитика' }));
await page.getByTestId('range-select').waitFor();
await scrollTop();
await page.waitForSelector('fd-bar-chart svg rect');
await pause(600);
await pick(page.getByTestId('range-select'), '3 месяца');
await page.waitForTimeout(900);
await moveTo(page.locator('fd-bar-chart svg'));
await page.mouse.move(700, 420, { steps: 20 });
await pause(1200);

await caption('Валюты: официальные курсы ЦБ');
await click(page.locator('aside nav').getByRole('link', { name: 'Валюты' }));
await page.getByTestId('fx-rates').waitFor();
await scrollTop();
await pause(1400);
await moveTo(page.getByTestId('fx-rates').locator('article').first());
await pause(700);

await caption('Динамика, корреляция и криптовалюта');
const gbp = page.getByRole('group', { name: 'Валюты на графике' }).getByRole('button', { name: 'GBP' });
await click(gbp);
await pick(page.getByTestId('fx-range'), '3 месяца');
await page.getByTestId('fx-range').scrollIntoViewIfNeeded();
await pause(900);
await page.getByTestId('fx-correlation').scrollIntoViewIfNeeded();
await pause(1300);
await page.getByTestId('fx-candles').scrollIntoViewIfNeeded();
await pause(1500);
await moveTo(page.getByTestId('fx-candles').locator('svg'));
await pause(600);

await caption('Операции: фильтры и поиск');
await click(page.locator('aside nav').getByRole('link', { name: 'Операции' }));
await page.getByTestId('transactions-table').waitFor();
await scrollTop();
await pause(700);
await pick(page.getByTestId('filter-type'), 'Расход');
await page.waitForTimeout(1000);
await moveTo(page.getByTestId('transactions-table'));
await pause(900);

await caption('Вернулись в обзор');
await click(page.locator('aside nav').getByRole('link', { name: 'Обзор' }));
await page.getByTestId('stat-cards').waitFor();
await scrollTop();
await pause(1200);
await caption(null);

const video = page.video();
await context.close();
const videoPath = await video.path();
await browser.close();

await convert(videoPath);
await rm(contextDir, { recursive: true, force: true });
