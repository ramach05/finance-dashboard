import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { AuthStore } from '@fd/api-client';
import { ROLE_LABELS } from '@fd/domain-models';
import { ThemeToggleComponent } from '@fd/ui';
import { NavigationProgressService } from '../navigation-progress.service';
import { prefetchPath, prefetchRemotes } from '../prefetch';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}

@Component({
  selector: 'fd-shell-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ButtonModule,
    DrawerModule,
    ThemeToggleComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      href="#main-content"
      class="sr-only rounded-md bg-brand px-3 py-2 text-sm font-medium text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50"
      >Перейти к содержимому</a
    >

    @if (progress.pending()) {
      <div
        class="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-brand/10"
        role="presentation"
      >
        <span class="fd-loading-bar__fill"></span>
      </div>
    }

    <p class="sr-only" role="status" aria-live="polite">
      {{ progress.pending() ? 'Загрузка раздела' : '' }}
    </p>

    <div
      class="mx-auto flex min-h-dvh w-full max-w-[1920px] min-[1920px]:border-x min-[1920px]:border-surface-200/70 dark:min-[1920px]:border-surface-800/70"
    >
      <aside
        class="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-surface-200 bg-[var(--fd-panel)] lg:flex xl:w-72 dark:border-surface-800"
        aria-label="Боковая панель"
      >
        <a routerLink="/dashboard" class="flex h-16 items-center gap-2.5 px-5">
          <span class="grid size-9 place-items-center rounded-xl bg-brand text-white shadow-sm">
            <i class="pi pi-chart-pie text-sm" aria-hidden="true"></i>
          </span>
          <span class="min-w-0">
            <span class="block font-semibold leading-tight tracking-tight">Finance</span>
            <span class="block text-[11px] uppercase tracking-wider text-slate-400">dashboard</span>
          </span>
        </a>

        <nav class="flex-1 overflow-y-auto px-3 py-2" aria-label="Основная навигация">
          <p class="px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Разделы
          </p>
          <ul class="flex flex-col gap-0.5">
            @for (item of nav; track item.path) {
              <li>
                <a
                  [routerLink]="item.path"
                  routerLinkActive
                  #active="routerLinkActive"
                  [class]="navItemClass(active.isActive, progress.covers(item.path))"
                  [attr.aria-current]="active.isActive ? 'page' : null"
                  (mouseenter)="prefetch(item.path)"
                  (focus)="prefetch(item.path)"
                >
                  @if (progress.covers(item.path)) {
                    <i class="pi pi-spinner pi-spin w-4 text-base" aria-hidden="true"></i>
                  } @else {
                    <i [class]="'pi ' + item.icon + ' w-4 text-base'" aria-hidden="true"></i>
                  }
                  <span class="truncate">{{ item.label }}</span>
                </a>
              </li>
            }
          </ul>
        </nav>

        <div class="border-t border-surface-200 p-3 dark:border-surface-800">
          <div class="flex items-center gap-2.5 px-2 pb-3">
            <span
              class="grid size-9 place-items-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-100"
              aria-hidden="true"
              >{{ initials() }}</span
            >
            <div class="min-w-0">
              <p class="truncate text-sm font-medium">{{ store.user()?.name ?? 'Гость' }}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400">{{ roleLabel() }}</p>
            </div>
          </div>
          <div class="flex items-center justify-between gap-1 px-1">
            <fd-theme-toggle />
            <p-button
              label="Выйти"
              icon="pi pi-sign-out"
              severity="secondary"
              text
              (onClick)="logout()"
            />
          </div>
        </div>
      </aside>

      <div class="flex min-w-0 flex-1 flex-col">
        <header
          class="sticky top-0 z-30 border-b border-surface-200 bg-[var(--fd-panel)]/95 backdrop-blur lg:hidden dark:border-surface-800"
        >
          <div class="flex h-14 items-center gap-2 px-4">
            <button
              type="button"
              class="grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Открыть меню"
              aria-controls="fd-mobile-menu"
              [attr.aria-expanded]="menuOpen()"
              (click)="menuOpen.set(true)"
            >
              <i class="pi pi-bars" aria-hidden="true"></i>
            </button>
            <a routerLink="/dashboard" class="flex items-center gap-2 font-semibold">
              <span class="grid size-7 place-items-center rounded-lg bg-brand text-white">
                <i class="pi pi-chart-pie text-xs" aria-hidden="true"></i>
              </span>
              Finance
            </a>
            <div class="ml-auto flex items-center gap-1">
              <fd-theme-toggle />
            </div>
          </div>
        </header>

        <main
          id="main-content"
          class="fd-container flex-1 py-4 md:py-6 lg:py-8"
          [attr.aria-busy]="progress.pending()"
        >
          <router-outlet />
        </main>

        <footer class="fd-container pb-5 text-xs text-slate-400 dark:text-slate-500">
          <p>Finance Dashboard · Angular, Native Federation, NestJS и Prisma</p>
        </footer>
      </div>
    </div>

    <p-drawer
      [visible]="menuOpen()"
      (visibleChange)="menuOpen.set($event)"
      position="left"
      [modal]="true"
      [showCloseIcon]="false"
      [style]="{ width: '18rem' }"
      ariaCloseLabel="Закрыть меню"
    >
      <div id="fd-mobile-menu" class="flex h-full flex-col">
        <div class="flex items-center justify-between px-4 py-3">
          <a routerLink="/dashboard" class="flex items-center gap-2 font-semibold" (click)="menuOpen.set(false)">
            <span class="grid size-8 place-items-center rounded-lg bg-brand text-white">
              <i class="pi pi-chart-pie text-xs" aria-hidden="true"></i>
            </span>
            Finance
          </a>
          <button
            type="button"
            class="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Закрыть меню"
            (click)="menuOpen.set(false)"
          >
            <i class="pi pi-times" aria-hidden="true"></i>
          </button>
        </div>

        <nav class="flex-1 overflow-y-auto px-3 py-2" aria-label="Мобильная навигация">
          <ul class="flex flex-col gap-0.5">
            @for (item of nav; track item.path) {
              <li>
                <a
                  [routerLink]="item.path"
                  routerLinkActive
                  #mobileActive="routerLinkActive"
                  [class]="navItemClass(mobileActive.isActive, progress.covers(item.path))"
                  [attr.aria-current]="mobileActive.isActive ? 'page' : null"
                  (click)="menuOpen.set(false)"
                  (mouseenter)="prefetch(item.path)"
                  (focus)="prefetch(item.path)"
                >
                  @if (progress.covers(item.path)) {
                    <i class="pi pi-spinner pi-spin w-4 text-base" aria-hidden="true"></i>
                  } @else {
                    <i [class]="'pi ' + item.icon + ' w-4 text-base'" aria-hidden="true"></i>
                  }
                  <span class="truncate">{{ item.label }}</span>
                </a>
              </li>
            }
          </ul>
        </nav>

        <div class="border-t border-surface-200 p-3 dark:border-surface-800">
          <div class="flex items-center gap-2.5 px-2 pb-3">
            <span
              class="grid size-9 place-items-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-100"
              aria-hidden="true"
              >{{ initials() }}</span
            >
            <div class="min-w-0">
              <p class="truncate text-sm font-medium">{{ store.user()?.name ?? 'Гость' }}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400">{{ roleLabel() }}</p>
            </div>
          </div>
          <p-button
            label="Выйти"
            icon="pi pi-sign-out"
            severity="secondary"
            text
            fluid
            (onClick)="logout()"
          />
        </div>
      </div>
    </p-drawer>
  `,
})
export class ShellLayoutComponent {
  protected readonly store = inject(AuthStore);
  protected readonly progress = inject(NavigationProgressService);
  private readonly router = inject(Router);

  protected readonly menuOpen = signal(false);

  constructor() {
    afterNextRender(() => prefetchRemotes());
  }

  protected readonly nav: NavItem[] = [
    { path: '/dashboard', label: 'Обзор', icon: 'pi-home' },
    { path: '/analytics', label: 'Аналитика', icon: 'pi-chart-line' },
    { path: '/markets', label: 'Валюты', icon: 'pi-dollar' },
    { path: '/accounts/transactions', label: 'Операции', icon: 'pi-wallet' },
    { path: '/accounts/accounts', label: 'Счета', icon: 'pi-credit-card' },
    { path: '/goals', label: 'Цели', icon: 'pi-flag' },
  ];

  protected readonly roleLabel = computed(() => {
    const role = this.store.user()?.role;
    return role ? ROLE_LABELS[role] : 'Наблюдатель';
  });

  protected readonly initials = computed(() => {
    const name = this.store.user()?.name?.trim();
    if (!name) {
      return 'FD';
    }
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  });

  protected navItemClass(active: boolean, pending = false): string {
    const base = 'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors';
    if (active) {
      return `${base} bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white`;
    }
    if (pending) {
      return `${base} bg-slate-50 text-slate-900 dark:bg-slate-800/60 dark:text-white`;
    }
    return `${base} text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white`;
  }

  protected prefetch(path: string): void {
    prefetchPath(path);
  }

  protected async logout(): Promise<void> {
    this.menuOpen.set(false);
    await this.store.logout();
    await this.router.navigate(['/login']);
  }
}
