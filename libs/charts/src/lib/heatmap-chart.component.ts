import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'fd-heatmap',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overflow-x-auto">
      <table class="w-full border-separate border-spacing-0.5 text-center text-[11px]">
        <caption class="sr-only">
          {{ caption() }}
        </caption>
        <thead>
          <tr>
            <th
              scope="col"
              class="sticky left-0 rounded bg-[var(--fd-panel)] px-1 py-1 text-left font-medium text-slate-400"
            ></th>
            @for (column of columns(); track column) {
              <th scope="col" class="px-1 py-1 font-medium text-slate-500 dark:text-slate-400">
                {{ column }}
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row; let rowIndex = $index) {
            <tr>
              <th
                scope="row"
                class="sticky left-0 rounded bg-[var(--fd-panel)] px-1 py-1 text-left font-medium text-slate-500 dark:text-slate-400"
              >
                {{ row }}
              </th>
              @for (column of columns(); track column; let columnIndex = $index) {
                <td
                  class="rounded px-1 py-1.5 tabular-nums"
                  [style.background]="cellColor(value(rowIndex, columnIndex))"
                  [style.color]="cellText(value(rowIndex, columnIndex))"
                  [attr.title]="
                    row + ' / ' + column + ': ' + formatValue()(value(rowIndex, columnIndex))
                  "
                >
                  {{ formatValue()(value(rowIndex, columnIndex)) }}
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class HeatmapComponent {
  readonly rows = input.required<string[]>();
  readonly columns = input.required<string[]>();
  readonly values = input.required<number[][]>();
  readonly formatValue = input<(value: number) => string>((value) => value.toFixed(2));
  readonly caption = input('Матрица значений');

  protected value(row: number, column: number): number {
    return this.values()[row]?.[column] ?? 0;
  }

  protected cellColor(value: number): string {
    const strength = 0.08 + Math.min(1, Math.abs(value)) * 0.72;
    return value >= 0
      ? `rgba(16, 185, 129, ${strength.toFixed(2)})`
      : `rgba(244, 63, 94, ${strength.toFixed(2)})`;
  }

  protected cellText(value: number): string {
    return Math.abs(value) >= 0.5 ? '#ffffff' : 'inherit';
  }
}
