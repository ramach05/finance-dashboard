import { writeFileSync } from 'node:fs';
import { CURRENCY_CODES, type FxSnapshot, type FxSnapshotPoint } from '../libs/market/src/lib/fx-models';
import { fetchCbrRates, fetchCandles, fetchCryptoQuotes, fetchFxHistory } from '../libs/market/src/lib/fx-api';

/** Обновляет снимок курсов, на котором страница валют работает без сети. */
async function main(): Promise<void> {
  const [{ date, rates }, history, crypto, candles] = await Promise.all([
    fetchCbrRates(),
    fetchFxHistory(CURRENCY_CODES, 30, 1),
    fetchCryptoQuotes().catch(() => []),
    fetchCandles(30).catch(() => []),
  ]);

  const dates = [...new Set(history.flatMap((item) => item.points.map((point) => point.date)))].sort();
  const points: FxSnapshotPoint[] = dates.map((day) => {
    const values: Record<string, number> = {};
    for (const item of history) {
      const point = item.points.find((entry) => entry.date === day);
      if (point) {
        values[item.code] = Number(point.value.toFixed(4));
      }
    }
    return { date: day, values };
  });

  const snapshot: FxSnapshot = {
    date,
    rates,
    history: points,
    crypto,
    candles: candles.slice(-60),
  };

  const body = `import type { FxSnapshot } from './fx-models';

/**
 * Снимок курсов на ${date.slice(0, 10)}: страница валют и тесты работают без сети.
 * Обновляется скриптом \`pnpm run fx:snapshot\`.
 */
export const FX_SNAPSHOT: FxSnapshot = ${JSON.stringify(snapshot, null, 2)};
`;
  writeFileSync('libs/market/src/lib/fx-snapshot.ts', body);
  console.log(
    `snapshot: ${rates.length} rates, ${points.length} days, ${crypto.length} coins, ${snapshot.candles.length} candles`,
  );
}

void main();
