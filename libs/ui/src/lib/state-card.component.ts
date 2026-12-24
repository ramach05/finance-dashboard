import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'fd-state-card',
  standalone: true,
  imports: [ButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fd-panel flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
      <span class="grid size-11 place-items-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
        <i [class]="icon()" aria-hidden="true"></i>
      </span>
      <div>
        <p class="font-medium">{{ title() }}</p>
        @if (message()) {
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">{{ message() }}</p>
        }
      </div>
      @if (actionLabel(); as label) {
        <p-button
          [label]="label"
          icon="pi pi-refresh"
          size="small"
          severity="secondary"
          outlined
          (onClick)="action.emit()"
        />
      }
    </div>
  `,
})
export class StateCardComponent {
  readonly title = input.required<string>();
  readonly message = input<string | null>(null);
  readonly icon = input('pi pi-inbox');
  readonly actionLabel = input<string | null>(null);
  readonly action = output<void>();
}
