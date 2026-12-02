import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { request as httpRequest } from 'node:http';

const root = process.cwd();
const apiTarget = { host: '127.0.0.1', port: Number(process.env.API_PORT ?? 3000) };

const apps = [
  { port: 4200, dir: resolve(root, 'dist/apps/shell/browser'), apiProxy: true },
  { port: 4201, dir: resolve(root, 'dist/apps/analytics/browser'), apiProxy: true },
  { port: 4202, dir: resolve(root, 'dist/apps/accounts/browser'), apiProxy: true },
];

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

function proxyApi(req, res) {
  const upstream = httpRequest(
    { ...apiTarget, method: req.method, path: req.url, headers: { ...req.headers, host: `${apiTarget.host}:${apiTarget.port}` } },
    (up) => {
      res.writeHead(up.statusCode ?? 502, up.headers);
      up.pipe(res);
    },
  );
  upstream.on('error', () => {
    res.writeHead(502, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ message: 'api unavailable' }));
  });
  req.pipe(upstream);
}

function serveFile(res, filePath) {
  res.writeHead(200, {
    'content-type': mime[extname(filePath)] ?? 'application/octet-stream',
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET, HEAD, OPTIONS',
  });
  const stream = createReadStream(filePath);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}

const isFileRequest = (path) => extname(path) !== '';

function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

for (const app of apps) {
  if (!existsSync(app.dir)) {
    console.error(`missing build output: ${app.dir} (run: pnpm exec nx run-many -t build)`);
    process.exit(1);
  }
  createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://localhost:${app.port}`);
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': 'GET, HEAD, OPTIONS',
      });
      res.end();
      return;
    }
    if (app.apiProxy && url.pathname.startsWith('/api')) {
      proxyApi(req, res);
      return;
    }
    const safePath = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    const candidate = join(app.dir, safePath);
    if (isFile(candidate)) {
      serveFile(res, candidate);
      return;
    }
    if (isFileRequest(safePath)) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(`not found: ${safePath}`);
      return;
    }
    serveFile(res, join(app.dir, 'index.html'));
  }).listen(app.port, () => console.log(`serving ${app.dir} on http://localhost:${app.port}`));
}
