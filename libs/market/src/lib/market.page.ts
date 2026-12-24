import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import {
  CandlestickChartComponent,
  HeatmapComponent,
  LineChartComponent,
  SparklineComponent,
  type ChartSeries,
} from '@fd/charts';
import { LoadingBarComponent, PageHeaderComponent, StateCardComponent } from '@fd/ui';
import { correlationMatrix } from './correlation';
import {
  CURRENCY_COLORS,
  CURRENCY_CODES,
  type CurrencyCode,
  type FxRangeDays,
} from './fx-models';
import { MarketStore } from './market.store';

interface ConverterOption {
  code: string;
  label: string;
  unitValue: number;
}

function shortDate(value: string): string {
  return new Date(value).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
}

function rateText(value: number): string {
  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value);
}

function cryptoText(value: number): string {
  return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(value)} ₽`;
}

@Component({
  selector: 'fd-market-page',
  standalone: true,
  imports: [
    FormsModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    SkeletonModule,
    LineChartComponent,
    SparklineComponent,
    HeatmapComponent,
    CandlestickChartComponent,
    LoadingBarComponent,
    PageHeaderComponent,
    StateCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative">
      <fd-loading-bar [active]="store.loading() && store.rates().length > 0" />

      <fd-page-header title="Валюты" subtitle="Курсы ЦБ РФ, динамика и криптовалюта">
        <p-button
          label="Обновить"
          icon="pi pi-refresh"
          severity="secondary"
          outlined
          [loading]="store.loading()"
          (onClick)="reload()"
          data-testid="fx-refresh"
        />
      </fd-page-header>

      @if (store.loading() && !store.rates().length) {
        <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
          @for (i of [1, 2, 3, 4, 5, 6, 7, 8]; track i) {
            <div class="fd-panel p-4"><p-skeleton height="5.5rem" /></div>
          }
        </div>
        <div class="mt-3 fd-panel p-4"><p-skeleton height="20rem" /></div>
      } @else if (store.error() && !store.rates().length) {
        <fd-state-card
          title="Не удалось загрузить курсы"
          [message]="store.error()"
          icon="pi pi-exclamation-triangle"
          actionLabel="Повторить"
          (action)="reload()"
        />
      } @else {
        <div class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span>ЦБ РФ на {{ rateDateLabel() }}</span>
          @if (store.ratesFallback()) {
            <span
              class="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
              data-testid="fx-source-badge"
              >сохраненный снимок</span
            >
          }
          @if (store.ratesFallback()) {
            <span class="text-amber-600 dark:text-amber-400">{{ store.error() }}</span>
          }
        </div>

        <section
          class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
          aria-label="Курсы валют к рублю"
          data-testid="fx-rates"
        >
          @for (rate of store.rates(); track rate.code) {
            <article class="fd-panel flex flex-col gap-2 p-4">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-sm font-semibold">{{ rate.code }}</p>
                  <p class="truncate text-xs text-slate-500 dark:text-slate-400">{{ rate.name }}</p>
                </div>
                <span class="tabular-nums text-lg font-semibold">{{ rateText(rate.unitValue) }} ₽</span>
              </div>
              <div class="flex items-end justify-between gap-2">
                <p class="text-xs tabular-nums" [class]="changeClass(rate.change)">
                  {{ signed(rate.change) }} ₽ ({{ signed(rate.changePercent) }}%)
                </p>
                <fd-sparkline [values]="spark(rate.code)" [color]="sparkColor(rate.code)" />
              </div>
            </article>
          }
        </section>

        <section class="fd-panel mt-3 p-4" aria-labelledby="fx-chart-title" data-testid="fx-chart">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="fx-chart-title" class="font-medium">Динамика валют</h2>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Индекс к первой точке периода, 100 = начало
                @if (store.historyFallback()) {
                  <span class="text-amber-600 dark:text-amber-400"> · из снимка</span>
                }
              </p>
            </div>
            <p-select
              [options]="ranges"
              optionLabel="label"
              optionValue="value"
              [ngModel]="store.range()"
              (ngModelChange)="setRange($event)"
              ariaLabel="Период"
              [style]="{ width: '10rem' }"
              data-testid="fx-range"
            />
          </div>

          <div class="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Валюты на графике">
            @for (code of codes; track code) {
              <button
                type="button"
                [class]="chipClass(code)"
                [attr.aria-pressed]="isSelected(code)"
                (click)="toggleCurrency(code)"
              >
                {{ code }}
              </button>
            }
          </div>

          @if (store.historyLoading()) {
            <p-skeleton height="18rem" />
          } @else {
            <fd-line-chart
              [series]="chartSeries()"
              [height]="300"
              [showDots]="false"
              [includeZero]="false"
              [valueFormat]="indexText"
              ariaLabel="Индекс курсов валют"
            />
          }
        </section>

        <div class="mt-3 grid gap-3 lg:grid-cols-2">
          <section
            class="fd-panel p-4"
            aria-labelledby="correlation-title"
            data-testid="fx-correlation"
          >
            <h2 id="correlation-title" class="font-medium">Корреляция за 30 дней</h2>
            <p class="mb-3 text-xs text-slate-500 dark:text-slate-400">
              Дневные доходности: 1 значит движение заодно, -1 врозь
            </p>
            <fd-heatmap
              [rows]="correlation().codes"
              [columns]="correlation().codes"
              [values]="correlation().values"
              caption="Матрица корреляции курсов валют"
            />
          </section>

          <section class="fd-panel p-4" aria-labelledby="converter-title" data-testid="fx-converter">
            <h2 id="converter-title" class="font-medium">Конвертер</h2>
            <p class="mb-3 text-xs text-slate-500 dark:text-slate-400">
              По курсу ЦБ на {{ rateDateLabel() }}
            </p>
            <div class="flex flex-col gap-2">
              <label class="text-xs text-slate-500 dark:text-slate-400" for="fx-amount"
                >Сумма</label
              >
              <input
                id="fx-amount"
                pInputText
                type="number"
                min="0"
                step="0.01"
                [ngModel]="amount()"
                (ngModelChange)="amount.set(toNumber($event))"
                data-testid="fx-amount"
              />
              <div class="grid items-end gap-2 sm:grid-cols-[1fr_auto_1fr]">
                <div class="flex flex-col gap-1">
                  <label class="text-xs text-slate-500 dark:text-slate-400" for="fx-from">Из</label>
                  <p-select
                    inputId="fx-from"
                    [options]="converterOptions()"
                    optionLabel="label"
                    optionValue="code"
                    [ngModel]="from()"
                    (ngModelChange)="from.set($event)"
                    data-testid="fx-from"
                  />
                </div>
                <p-button
                  icon="pi pi-arrow-right-arrow-left"
                  severity="secondary"
                  text
                  ariaLabel="Поменять валюты местами"
                  (onClick)="swap()"
                  data-testid="fx-swap"
                />
                <div class="flex flex-col gap-1">
                  <label class="text-xs text-slate-500 dark:text-slate-400" for="fx-to">В</label>
                  <p-select
                    inputId="fx-to"
                    [options]="converterOptions()"
                    optionLabel="label"
                    optionValue="code"
                    [ngModel]="to()"
                    (ngModelChange)="to.set($event)"
                    data-testid="fx-to"
                  />
                </div>
              </div>
              <p class="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60">
                <span class="text-slate-500 dark:text-slate-400">{{ amountText() }} =</span>
                <span class="ml-1 font-semibold tabular-nums" data-testid="fx-result"
                  >{{ convertedText() }}</span
                >
              </p>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                1 {{ from() }} = {{ unitRateText() }}
              </p>
            </div>
          </section>
        </div>

        <section class="mt-3" aria-labelledby="crypto-title">
          <div class="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="crypto-title" class="font-medium">Криптовалюта</h2>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Рублевые цены обновляются каждую минуту
              </p>
            </div>
            <p-select
              [options]="candleRanges"
              optionLabel="label"
              optionValue="value"
              [ngModel]="store.candleDays()"
              (ngModelChange)="setCandleDays($event)"
              ariaLabel="Период свечей"
              [style]="{ width: '9rem' }"
              data-testid="fx-candle-range"
            />
          </div>

          <div class="grid gap-3 lg:grid-cols-[18rem_1fr]">
            <div class="flex flex-col gap-3">
              @for (quote of store.crypto(); track quote.id) {
                <article class="fd-panel flex flex-col gap-1 p-4">
                  <div class="flex items-center justify-between gap-2">
                    <p class="text-sm font-semibold uppercase">{{ quote.symbol }}</p>
                    <p class="text-xs text-slate-500 dark:text-slate-400">{{ quote.name }}</p>
                  </div>
                  <p class="text-xl font-semibold tabular-nums">{{ cryptoText(quote.price) }}</p>
                  <p class="text-xs tabular-nums" [class]="changeClass(quote.change24h)">
                    {{ signed(quote.change24h) }}% за 24 часа
                  </p>
                </article>
              }
              @if (store.cryptoFallback()) {
                <p class="text-xs text-amber-600 dark:text-amber-400">
                  Цены криптовалют из сохраненного снимка.
                </p>
              }
            </div>

            <div class="fd-panel min-w-0 p-4" data-testid="fx-candles">
              <h3 class="mb-2 text-sm font-medium">Свечи BTC</h3>
              @if (store.candlesLoading()) {
                <p-skeleton height="20rem" />
              } @else {
                <fd-candlestick-chart
                  [candles]="store.candles()"
                  [height]="320"
                  [valueFormat]="cryptoText"
                  [labelFormat]="candleLabel"
                  ariaLabel="Свечной график биткоина к рублю"
                />
              }
            </div>
          </div>
        </section>
      }
    </div>
  `,
})
export class MarketPage implements OnInit {
  protected readonly store = inject(MarketStore);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly codes = CURRENCY_CODES;
  protected readonly rateText = rateText;
  protected readonly cryptoText = cryptoText;
  protected readonly indexText = (value: number): string => value.toFixed(1);

  protected readonly chartCodes = signal<CurrencyCode[]>(['USD', 'EUR', 'CNY']);
  protected readonly amount = signal(1000);
  protected readonly from = signal('USD');
  protected readonly to = signal('RUB');

  protected readonly ranges: Array<{ label: string; value: FxRangeDays }> = [
    { label: '1 месяц', value: 30 },
    { label: '3 месяца', value: 90 },
    { label: '12 месяцев', value: 365 },
  ];

  protected readonly candleRanges: Array<{ label: string; value: 7 | 30 }> = [
    { label: '7 дней', value: 7 },
    { label: '30 дней', value: 30 },
  ];

  protected readonly rateDateLabel = computed(() => {
    const date = this.store.rateDate();
    if (!date) {
      return 'сегодня';
    }
    return new Date(date).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  });

  private readonly sparkByCode = computed(() => {
    const map = new Map<string, number[]>();
    for (const series of this.store.daily()) {
      map.set(
        series.code,
        series.points.map((point) => point.value),
      );
    }
    return map;
  });

  protected readonly converterOptions = computed<ConverterOption[]>(() => [
    { code: 'RUB', label: 'RUB · Рубль', unitValue: 1 },
    ...this.store.rates().map((rate) => ({
      code: rate.code,
      label: `${rate.code} · ${rate.name}`,
      unitValue: rate.unitValue,
    })),
  ]);

  protected readonly chartSeries = computed<ChartSeries[]>(() => {
    const selected = this.chartCodes();
    return this.store
      .history()
      .filter((series) => selected.includes(series.code as CurrencyCode))
      .map((series) => {
        const base = series.points[0]?.value ?? 0;
        return {
          id: series.code,
          name: series.code,
          color: CURRENCY_COLORS[series.code as CurrencyCode] ?? '#6366f1',
          points: series.points.map((point) => ({
            label: shortDate(point.date),
            value: base > 0 ? (point.value / base) * 100 : 0,
          })),
        };
      })
      .filter((series) => series.points.length > 1);
  });

  protected readonly correlation = computed(() => {
    const series = this.store.daily().filter((item) => item.points.length > 2);
    return correlationMatrix(series);
  });

  protected readonly converted = computed(() => {
    const from = this.rateOf(this.from());
    const to = this.rateOf(this.to());
    return to > 0 ? (this.amount() * from) / to : 0;
  });

  protected readonly convertedText = computed(
    () =>
      `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(this.converted())} ${this.to()}`,
  );

  protected readonly amountText = computed(
    () =>
      `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(this.amount())} ${this.from()}`,
  );

  protected readonly unitRateText = computed(() => {
    const rate = this.rateOf(this.from()) / this.rateOf(this.to());
    return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 4 }).format(rate)} ${this.to()}`;
  });

  protected readonly candleLabel = (time: number): string =>
    new Date(time).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

  constructor() {
    const timer = setInterval(() => void this.store.refreshCrypto(), 60_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  ngOnInit(): void {
    void this.store.load();
  }

  protected spark(code: string): number[] {
    return this.sparkByCode().get(code) ?? [];
  }

  protected sparkColor(code: string): string {
    const values = this.spark(code);
    const first = values[0];
    const last = values[values.length - 1];
    return first !== undefined && last !== undefined && last < first ? '#f43f5e' : '#10b981';
  }

  protected isSelected(code: CurrencyCode): boolean {
    return this.chartCodes().includes(code);
  }

  protected toggleCurrency(code: CurrencyCode): void {
    const selected = this.chartCodes();
    const next = selected.includes(code)
      ? selected.filter((item) => item !== code)
      : [...selected, code];
    this.chartCodes.set(next.length ? next : [code]);
  }

  protected chipClass(code: CurrencyCode): string {
    const base =
      'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';
    return this.isSelected(code)
      ? `${base} border-brand bg-brand/10 text-brand dark:text-indigo-300`
      : `${base} border-surface-200 text-slate-500 hover:border-slate-300 dark:border-surface-700 dark:text-slate-400`;
  }

  protected changeClass(value: number): string {
    return value > 0
      ? 'text-emerald-600 dark:text-emerald-400'
      : value < 0
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-slate-500 dark:text-slate-400';
  }

  protected signed(value: number): string {
    const formatted = new Intl.NumberFormat('ru-RU', {
      maximumFractionDigits: Math.abs(value) < 0.01 ? 4 : 2,
    }).format(Math.abs(value));
    return value > 0 ? `+${formatted}` : value < 0 ? `-${formatted}` : formatted;
  }

  protected setRange(range: FxRangeDays): void {
    void this.store.setRange(range);
  }

  protected setCandleDays(days: 7 | 30): void {
    void this.store.setCandleDays(days);
  }

  protected reload(): void {
    void this.store.reload();
  }

  protected swap(): void {
    const from = this.from();
    this.from.set(this.to());
    this.to.set(from);
  }

  protected toNumber(value: string | number): number {
    const parsed = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  private rateOf(code: string): number {
    return this.converterOptions().find((option) => option.code === code)?.unitValue ?? 1;
  }
}

