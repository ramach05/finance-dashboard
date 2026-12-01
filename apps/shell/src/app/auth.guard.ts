import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from '@fd/api-client';

export const authGuard: CanActivateFn = async () => {
  const store = inject(AuthStore);
  const router = inject(Router);
  if (store.status() === 'anon') {
    await store.restore();
  }
  return store.isAuthed() ? true : router.createUrlTree(['/login']);
};

export const anonGuard: CanActivateFn = async () => {
  const store = inject(AuthStore);
  const router = inject(Router);
  if (store.status() === 'anon') {
    await store.restore();
  }
  return store.isAuthed() ? router.createUrlTree(['/dashboard']) : true;
};
