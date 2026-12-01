import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { AuthStore } from '@fd/api-client';
import { ROLE_LABELS } from '@fd/domain-models';
import { ThemeToggleComponent } from '@fd/ui';

@Component({
  selector: 'fd-shell-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonModule, TagModule, ThemeToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen flex flex-col">
      <header class="fd-panel sticky top-0 z-10 !rounded-none !border-x-0 !border-t-0 px-4 py-3 flex items-center gap-4">
        <a routerLink="/dashboard" class="font-bold tracking-tight text-lg">Финансы</a>
        <nav class="flex items-center gap-1 flex-wrap" aria-label="Основная навигация">
          @for (item of nav; track item.path) {
            <a
              routerLink [routerLink]="item.path"
              routerLinkActive
              #active="routerLinkActive"
              class="px-3 py-1.5 rounded-lg text-sm font-medium opacity-80 hover:opacity-100 transition"
              [class.bg-surface-200]="active.isActive"
              [class.opacity-100]="active.isActive"
              [attr.aria-current]="active.isActive ? 'page' : null"
              >{{ item.label }}</a
            >
          }
        </nav>
        <div class="ml-auto flex items-center gap-2">
          <span class="text-sm hidden sm:inline">{{ store.user()?.name }}</span>
          @if (store.user(); as user) {
            <p-tag [severity]="user.role === 'FINANCE' ? 'success' : 'info'" [value]="roleLabel(user.role)" />
          }
          <fd-theme-toggle />
          <p-button label="Выйти" icon="pi pi-sign-out" severity="secondary" text (onClick)="logout()" />
        </div>
      </header>
      <main class="flex-1 w-full max-w-6xl mx-auto p-4">
        <router-outlet />
      </main>
      <footer class="px-4 py-3 text-xs opacity-60 text-center">
        Finance Dashboard pet-project: Angular {{ '{' }}signals + zoneless{{ '}' }} + Native Federation MFE + NestJS/Prisma
      </footer>
    </div>
  `,
})
export class ShellLayoutComponent {
  protected readonly store = inject(AuthStore);
  private readonly router = inject(Router);

  protected readonly nav = [
    { path: '/dashboard', label: 'Обзор' },
    { path: '/analytics', label: 'Аналитика' },
    { path: '/accounts', label: 'Счета и операции' },
    { path: '/goals', label: 'Цели' },
  ];

  protected roleLabel(role: keyof typeof ROLE_LABELS): string {
    return ROLE_LABELS[role];
  }

  protected async logout(): Promise<void> {
    await this.store.logout();
    await this.router.navigate(['/login']);
  }
}
