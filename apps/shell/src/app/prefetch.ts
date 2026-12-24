import { loadRemoteModule } from '@angular-architects/native-federation';

const remotes: Record<string, () => Promise<unknown>> = {
  '/analytics': () => loadRemoteModule('analytics', './ROUTES'),
  '/accounts': () => loadRemoteModule('accounts', './ROUTES'),
};

const pages: Record<string, () => Promise<unknown>> = {
  '/dashboard': () => import('./pages/dashboard.page'),
  '/goals': () => import('./pages/goals.page'),
  '/markets': () => import('@fd/market'),
};

const warmed = new Map<string, Promise<unknown>>();

function warm(key: string, load: () => Promise<unknown>): void {
  if (warmed.has(key)) {
    return;
  }
  warmed.set(
    key,
    load().catch(() => undefined),
  );
}

/** Греет чанк раздела, чтобы клик по меню не ждал сеть. */
export function prefetchPath(path: string): void {
  const target = path.split('?')[0] ?? path;
  const remote = Object.keys(remotes).find((prefix) => target.startsWith(prefix));
  const loader = remote ? remotes[remote] : pages[target];
  if (!loader) {
    return;
  }
  warm(remote ?? target, loader);
}

function slowConnection(): boolean {
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  const type = connection?.effectiveType ?? '';
  return Boolean(connection?.saveData) || type === 'slow-2g' || type === '2g';
}

/** Прогревает разделы после входа: первый клик по меню становится почти мгновенным. */
export function prefetchRemotes(): void {
  if (typeof navigator === 'undefined' || slowConnection()) {
    return;
  }
  const load = (): void => {
    for (const [key, loader] of Object.entries(remotes)) {
      warm(key, loader);
    }
    warm('/goals', pages['/goals'] ?? (() => Promise.resolve()));
    warm('/markets', pages['/markets'] ?? (() => Promise.resolve()));
  };
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(load, { timeout: 3000 });
    return;
  }
  setTimeout(load, 1200);
}
