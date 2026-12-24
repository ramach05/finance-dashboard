import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'fd-loading-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (active()) {
      <div
        class="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden rounded-t-xl bg-brand/10"
        role="presentation"
      >
        <span class="fd-loading-bar__fill"></span>
      </div>
    }
  `,
})
export class LoadingBarComponent {
  /** Показывает тонкую полосу поверх контейнера, у которого задан `relative`. */
  readonly active = input(false);
}
