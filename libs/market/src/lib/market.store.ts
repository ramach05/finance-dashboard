import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { DataRefreshService } from '@fd/ui';
import { fetchCandles, fetchCbrRates, fetchCryptoQuotes, fetchFxHistory } from './fx-api';
import { FX_SNAPSHOT } from './fx-snapshot';
import {
  CURRENCY_CODES,
  type Candle,
  type CryptoQuote,
  type CurrencyRate,
  type FxHistory,
  type FxRangeDays,
} from './fx-models';

export type CandleDays = 7 | 30;

const CACHE_TTL_MS = 5 * 60 * 1000;

interface MarketState {
  rates: CurrencyRate[];
  rateDate: string | null;
  daily: FxHistory[];
  history: FxHistory[];
  range: FxRangeDays;
  crypto: CryptoQuote[];
  candles: Candle[];
  candleDays: CandleDays;
  loading: boolean;
  historyLoading: boolean;
  cryptoLoading: boolean;
  candlesLoading: boolean;
  ratesFallback: boolean;
  historyFallback: boolean;
  cryptoFallback: boolean;
  candlesFallback: boolean;
  error: string | null;
  updatedAt: number | null;
  dataVersion: number;
}

const initialState: MarketState = {
  rates: [],
  rateDate: null,
  daily: [],
  history: [],
  range: 30,
  crypto: [],
  candles: [],
  candleDays: 30,
  loading: false,
  historyLoading: false,
  cryptoLoading: false,
  candlesLoading: false,
  ratesFallback: false,
  historyFallback: false,
  cryptoFallback: false,
  candlesFallback: false,
  error: null,
  updatedAt: null,
  dataVersion: -1,
};

function snapshotHistory(): FxHistory[] {
  return CURRENCY_CODES.map((code) => ({
    code,
    points: FX_SNAPSHOT.history.flatMap((point) => {
      const value = point.values[code];
      return typeof value === 'number' && value > 0 ? [{ date: point.date, value }] : [];
    }),
  }));
}

function rangeStep(range: FxRangeDays): number {
  return range === 90 ? 7 : range === 365 ? 30 : 1;
}

async function loadHistory(
  range: FxRangeDays,
): Promise<{ history: FxHistory[]; fallback: boolean }> {
  try {
    const history = await fetchFxHistory(CURRENCY_CODES, range, rangeStep(range));
    if (history.every((item) => item.points.length > 1)) {
      return { history, fallback: false };
    }
  } catch {
    /* источник недоступен, отдаем снимок */
  }
  return { history: snapshotHistory(), fallback: true };
}

export const MarketStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withMethods((store) => {
    const refresh = inject(DataRefreshService);

    async function load(force = false): Promise<void> {
      const updatedAt = store.updatedAt();
      const fresh =
        !force &&
        updatedAt !== null &&
        store.dataVersion() === refresh.version() &&
        Date.now() - updatedAt < CACHE_TTL_MS;
      if (fresh) {
        return;
      }
      patchState(store, {
        loading: true,
        cryptoLoading: store.crypto().length === 0,
        candlesLoading: store.candles().length === 0,
        error: null,
      });

      const warm = store.updatedAt() !== null && !force;
      const historyTask = loadHistory(store.range()).catch(() => ({
        history: snapshotHistory(),
        fallback: true,
      }));
      const cryptoTask = (warm ? Promise.resolve(store.crypto()) : fetchCryptoQuotes()).catch(
        () => null,
      );
      const candlesTask = (warm ? Promise.resolve(store.candles()) : fetchCandles(store.candleDays())).catch(
        () => null,
      );

      const rates = await fetchCbrRates().catch(() => null);
      patchState(
        store,
        rates
          ? { rates: rates.rates, rateDate: rates.date, ratesFallback: false }
          : { rates: FX_SNAPSHOT.rates, rateDate: FX_SNAPSHOT.date, ratesFallback: true },
      );

      const [history, crypto, candles] = await Promise.all([historyTask, cryptoTask, candlesTask]);
      const cryptoLive = Boolean(crypto?.length);
      const candlesLive = Boolean(candles?.length);
      const historyValue = history.history;

      patchState(store, {
        daily: store.range() === 30 ? historyValue : store.daily(),
        history: store.range() === 30 ? historyValue : store.history(),
        historyFallback: history.fallback,
        crypto: cryptoLive && crypto ? crypto : FX_SNAPSHOT.crypto,
        cryptoFallback: !cryptoLive,
        candles: candlesLive && candles ? candles : FX_SNAPSHOT.candles,
        candlesFallback: !candlesLive,
        loading: false,
        cryptoLoading: false,
        candlesLoading: false,
        error: rates ? null : 'Источник курсов недоступен, показан сохраненный снимок.',
        updatedAt: Date.now(),
        dataVersion: refresh.version(),
      });
    }

    return {
      load,
      async setRange(range: FxRangeDays): Promise<void> {
        if (store.range() === range) {
          return;
        }
        patchState(store, { range });
        if (range === 30 && store.daily().length) {
          patchState(store, { history: store.daily(), historyFallback: false });
          return;
        }
        patchState(store, { historyLoading: true });
        const result = await loadHistory(range);
        patchState(store, {
          history: result.history,
          historyFallback: result.fallback,
          historyLoading: false,
        });
      },
      async setCandleDays(days: CandleDays): Promise<void> {
        if (store.candleDays() === days) {
          return;
        }
        patchState(store, { candleDays: days, candlesLoading: true });
        try {
          const candles = await fetchCandles(days);
          if (!candles.length) {
            throw new Error('Нет свечей');
          }
          patchState(store, { candles, candlesLoading: false, candlesFallback: false });
        } catch {
          patchState(store, {
            candles: FX_SNAPSHOT.candles,
            candlesLoading: false,
            candlesFallback: true,
          });
        }
      },
      async refreshCrypto(): Promise<void> {
        try {
          const crypto = await fetchCryptoQuotes();
          if (crypto.length) {
            patchState(store, { crypto, cryptoFallback: false });
          }
        } catch {
          /* прошлые значения остаются на экране */
        }
      },
      async reload(): Promise<void> {
        patchState(store, { crypto: [], candles: [] });
        await load(true);
      },
    };
  }),
);
