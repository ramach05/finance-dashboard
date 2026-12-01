import type { AuthTokens, PublicUser } from '@fd/domain-models';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const ACCESS_KEY = 'fd.access';
const REFRESH_KEY = 'fd.refresh';
const USER_KEY = 'fd.user';

function defaultStorage(): StorageLike {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    /* storage blocked (private mode) - fall through to memory */
  }
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

export class SessionStore {
  private readonly storage: StorageLike;

  constructor(storage?: StorageLike) {
    this.storage = storage ?? defaultStorage();
  }

  saveTokens(tokens: AuthTokens): void {
    this.storage.setItem(ACCESS_KEY, tokens.accessToken);
    this.storage.setItem(REFRESH_KEY, tokens.refreshToken);
    this.storage.setItem(USER_KEY, JSON.stringify(tokens.user));
  }

  access(): string | null {
    return this.storage.getItem(ACCESS_KEY);
  }

  refresh(): string | null {
    return this.storage.getItem(REFRESH_KEY);
  }

  user(): PublicUser | null {
    const raw = this.storage.getItem(USER_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as PublicUser;
    } catch {
      return null;
    }
  }

  clear(): void {
    this.storage.removeItem(ACCESS_KEY);
    this.storage.removeItem(REFRESH_KEY);
    this.storage.removeItem(USER_KEY);
  }
}
