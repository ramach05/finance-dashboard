import { spawn } from 'node:child_process';
import { mkdirSync, openSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const logDir = process.env.CI_LOG_DIR ?? '/tmp/fd-ci';
const apiPort = process.env.API_PORT ?? '3000';
const shellPort = process.env.SHELL_PORT ?? '4200';
const analyticsPort = process.env.ANALYTICS_PORT ?? '4201';
const accountsPort = process.env.ACCOUNTS_PORT ?? '4202';
const api = process.env.API_URL ?? `http://127.0.0.1:${apiPort}`;
const shell = process.env.E2E_SHELL_URL ?? `http://127.0.0.1:${shellPort}`;
const analytics = process.env.E2E_ANALYTICS_URL ?? `http://127.0.0.1:${analyticsPort}`;
const accounts = process.env.E2E_ACCOUNTS_URL ?? `http://127.0.0.1:${accountsPort}`;

const services = [
  { name: 'api', entry: 'dist/apps/api/main.js' },
  { name: 'servers', entry: 'scripts/e2e-server.mjs' },
];

const [major, minor] = process.versions.node.split('.').map(Number);
const env = {
  ...process.env,
  HOST: process.env.HOST ?? '127.0.0.1',
  PORT: process.env.API_PORT ?? process.env.PORT ?? '3000',
  API_PORT: apiPort,
  SHELL_PORT: shellPort,
  ANALYTICS_PORT: analyticsPort,
  ACCOUNTS_PORT: accountsPort,
  API_PROXY_TARGET: process.env.API_PROXY_TARGET ?? api,
};
if (major === 22 && minor < 12) {
  env.NODE_OPTIONS = [process.env.NODE_OPTIONS, '--experimental-require-module'].filter(Boolean).join(' ');
}

const endpoints = [
  `${api}/api/health`,
  `${analytics}/remoteEntry.json`,
  `${accounts}/remoteEntry.json`,
  `${shell}/`,
  `${shell}/api/health`,
];

mkdirSync(logDir, { recursive: true });

for (const service of services) {
  const fd = openSync(`${logDir}/${service.name}.log`, 'w');
  const child = spawn(process.execPath, [service.entry], { cwd: root, env, stdio: ['ignore', fd, fd], detached: true });
  child.unref();
  console.log(`started ${service.name} (pid ${child.pid}) -> ${logDir}/${service.name}.log`);
}

const ready = async (url) => {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(2_000) })).status < 400;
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
