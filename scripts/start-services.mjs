import { spawn } from 'node:child_process';
import { mkdirSync, openSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const logDir = process.env.CI_LOG_DIR ?? '/tmp/fd-ci';
const shell = process.env.E2E_SHELL_URL ?? 'http://localhost:4200';
const api = process.env.API_URL ?? 'http://localhost:3000';
const analytics = process.env.E2E_ANALYTICS_URL ?? 'http://localhost:4201';
const accounts = process.env.E2E_ACCOUNTS_URL ?? 'http://localhost:4202';

const services = [
  { name: 'api', entry: 'dist/apps/api/main.js' },
  { name: 'servers', entry: 'scripts/e2e-server.mjs' },
];

const endpoints = [
  `${api}/health`,
  `${analytics}/remoteEntry.json`,
  `${accounts}/remoteEntry.json`,
  `${shell}/`,
  `${shell}/api/health`,
];

mkdirSync(logDir, { recursive: true });

for (const service of services) {
  const fd = openSync(`${logDir}/${service.name}.log`, 'w');
  const child = spawn(process.execPath, [service.entry], { cwd: root, stdio: ['ignore', fd, fd], detached: true });
  child.unref();
  console.log(`started ${service.name} (pid ${child.pid}) -> ${logDir}/${service.name}.log`);
}

const ready = async (url) => {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(2_000) })).status < 500;
  } catch {
    return false;
  }
};

const pending = new Set(endpoints);
for (let attempt = 0; attempt < 60 && pending.size > 0; attempt += 1) {
  await new Promise((resolve) => setTimeout(resolve, 1_000));
  for (const url of [...pending]) {
    if (await ready(url)) {
      pending.delete(url);
      console.log('ready:', url);
    }
  }
}

if (pending.size > 0) {
  for (const url of pending) {
    console.error('not ready:', url);
  }
  for (const service of services) {
    console.error(`--- ${service.name}.log ---`);
    console.error(readFileSync(`${logDir}/${service.name}.log`, 'utf8'));
  }
  process.exit(1);
}

console.log('all services ready');
