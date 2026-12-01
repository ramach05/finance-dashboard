import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiClient, AuthStore } from '../index';
import { createFakeApiClient, fakeUser } from './testing';

describe('AuthStore', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
  });

  function prepare(stubs: Parameters<typeof createFakeApiClient>[0] = {}) {
    TestBed.configureTestingModule({
      providers: [{ provide: ApiClient, useValue: createFakeApiClient(stubs) }],
    });
    return TestBed.inject(AuthStore);
  }

  it('authenticates user', async () => {
    const store = prepare({
      login: async () => ({ accessToken: 'a', refreshToken: 'r', expiresIn: 900, user: fakeUser }),
    });

    const ok = await store.login('finance@finance.local', 'DemoPass123!');

    expect(ok).toBe(true);
    expect(store.isAuthed()).toBe(true);
    expect(store.isFinance()).toBe(true);
    expect(store.user()?.email).toBe('finance@finance.local');
  });

  it('exposes error for bad credentials', async () => {
    const store = prepare({
      login: async () => {
        throw new Error('Неверный email или пароль');
      },
    });

    const ok = await store.login('x@y.z', 'wrong-password');

    expect(ok).toBe(false);
    expect(store.status()).toBe('anon');
    expect(store.error()).toBe('Неверный email или пароль');
  });

  it('restores session from storage', async () => {
    const store = prepare({ restore: async () => fakeUser });

    await store.restore();

    expect(store.isAuthed()).toBe(true);
    expect(store.user()?.role).toBe('FINANCE');
  });
});
