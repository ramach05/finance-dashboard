import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

export interface SectionTab {
  label: string;
  link: string;
}

@Component({
  selector: 'fd-section-tabs',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav
      class="mb-4 flex items-center gap-1 border-b border-surface-200 dark:border-surface-800"
      aria-label="Разделы"
    >
      @for (tab of tabs(); track tab.link) {
        <a
          [routerLink]="tab.link"
          routerLinkActive
          #active="routerLinkActive"
          [class]="tabClass(active.isActive)"
          [attr.aria-current]="active.isActive ? 'page' : null"
        >
          {{ tab.label }}
        </a>
      }
    </nav>
  `,
})
export class SectionTabsComponent {
  readonly tabs = input.required<SectionTab[]>();

  protected tabClass(active: boolean): string {
    const base = '-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors';
    return active
      ? `${base} border-brand text-slate-900 dark:border-indigo-400 dark:text-white`
      : `${base} border-transparent text-slate-500 hover:border-surface-300 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100`;
  }
}
