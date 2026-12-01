import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiClient, AuthStore } from '@fd/api-client';
import { createFakeApiClient, fakeUser } from '@fd/api-client/testing';
import { anonGuard, authGuard } from './auth.guard';

const route = {} as ActivatedRouteSnapshot;
const state = { url: '/dashboard' } as RouterStateSnapshot;

describe('auth guards', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('redirects anonymous users to login', async () => {
    TestBed.overrideProvider(ApiClient, { useValue: createFakeApiClient({ restore: async () => null }) });

    const result = await TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(result).not.toBe(true);
    expect(result instanceof UrlTree && result.toString()).toBe('/login');
  });

  it('allows authenticated users', async () => {
    TestBed.overrideProvider(ApiClient, { useValue: createFakeApiClient({ restore: async () => fakeUser }) });

    const result = await TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(result).toBe(true);
    expect(TestBed.inject(AuthStore).isAuthed()).toBe(true);
  });

  it('keeps authenticated users away from login', async () => {
    TestBed.overrideProvider(ApiClient, { useValue: createFakeApiClient({ restore: async () => fakeUser }) });

    const result = await TestBed.runInInjectionContext(() => anonGuard(route, state));

    expect(result instanceof UrlTree && result.toString()).toBe('/dashboard');
    expect(TestBed.inject(Router)).toBeTruthy();
  });
});
