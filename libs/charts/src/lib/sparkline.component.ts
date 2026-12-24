import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { linePath } from './chart-scales';

@Component({
  selector: 'fd-sparkline',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.viewBox]="viewBox()"
      [attr.width]="width()"
      [attr.height]="height()"
      class="overflow-visible"
      aria-hidden="true"
    >
      @if (path()) {
        <path
          [attr.d]="path()"
          fill="none"
          [attr.stroke]="color()"
          stroke-width="1.6"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
      }
    </svg>
  `,
})
export class SparklineComponent {
  readonly values = input.required<number[]>();
  readonly color = input('#6366f1');
  readonly width = input(96);
  readonly height = input(28);

  protected readonly viewBox = computed(() => `0 0 ${this.width()} ${this.height()}`);

  protected readonly path = computed(() => {
    const values = this.values().filter((value) => Number.isFinite(value));
    if (values.length < 2) {
      return '';
    }
    const pad = 2;
    const width = Math.max(1, this.width() - pad * 2);
    const height = Math.max(1, this.height() - pad * 2);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const points = values.map(
      (value, index) =>
        [
          pad + (index / (values.length - 1)) * width,
          pad + height - ((value - min) / span) * height,
        ] as [number, number],
    );
    return linePath(points);
  });
}
