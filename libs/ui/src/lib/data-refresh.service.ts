import { Injectable, signal } from '@angular/core';

/** Общий счетчик изменений данных: сторы сверяют его с версией своего кэша. */
@Injectable({ providedIn: 'root' })
export class DataRefreshService {
  readonly version = signal(0);

  bump(): void {
    this.version.update((value) => value + 1);
  }
}
