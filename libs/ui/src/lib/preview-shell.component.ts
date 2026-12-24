import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeToggleComponent } from './theme-toggle.component';

/** Каркас автономного запуска удалённого приложения, без оболочки. */
@Component({
  selector: 'fd-preview-shell',
  standalone: true,
  imports: [RouterOutlet, ThemeToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-dvh">
      <header class="border-b border-surface-200 bg-[var(--fd-panel)] dark:border-surface-800">
        <div class="fd-container flex h-14 items-center gap-3">
          <span class="grid size-8 place-items-center rounded-lg bg-brand text-white">
            <i class="pi pi-chart-pie text-xs" aria-hidden="true"></i>
          </span>
          <span class="font-semibold">{{ appName() }}</span>
          <span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-300">
            автономный запуск
          </span>
          <div class="ml-auto">
            <fd-theme-toggle />
          </div>
        </div>
      </header>
      <main class="fd-container py-6">
        <router-outlet />
      </main>
    </div>
  `,
})
export class PreviewShellComponent {
  readonly appName = input.required<string>();
}
