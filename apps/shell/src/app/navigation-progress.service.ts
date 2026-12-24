import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';

/** Состояние перехода маршрута: полоса прогресса и подсветка кликнутого пункта меню. */
@Injectable({ providedIn: 'root' })
export class NavigationProgressService {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly pending = signal(false);
  readonly url = signal<string | null>(null);

  constructor() {
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.pending.set(true);
        this.url.set(event.url.split('?')[0] ?? event.url);
        return;
      }
      if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError
      ) {
        this.pending.set(false);
        this.url.set(null);
      }
    });
  }

  /** Переход еще не завершился, но пункт меню уже можно пометить как выбранный. */
  covers(path: string): boolean {
    const target = this.url();
    if (!this.pending() || !target) {
      return false;
    }
    return target === path || target.startsWith(`${path}/`);
  }
}
