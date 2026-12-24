import { describe, expect, it } from 'vitest';
import { historyDates, parseCbrRates, parseRubDay } from './fx-api';
import { correlationMatrix, dailyReturns, pearson } from './correlation';
import { FX_SNAPSHOT } from './fx-snapshot';
import { CURRENCY_CODES } from './fx-models';

const payload = {
  Date: '2026-12-24T11:30:00+03:00',
  Valute: {
    USD: { Nominal: 1, Value: 82.3316, Previous: 82.7624, Name: 'Доллар США' },
    JPY: { Nominal: 100, Value: 50.9478, Previous: 51.2112, Name: 'Японских иен' },
    XXX: { Nominal: 1, Value: 1, Previous: 1, Name: 'Неизвестная' },
  },
};

describe('parseCbrRates', () => {
  it('returns known currencies in a stable order', () => {
    const rates = parseCbrRates(payload);
    expect(rates.map((rate) => rate.code)).toEqual(['USD', 'JPY']);
  });

  it('divides by the nominal so the rate is per one unit', () => {
    const jpy = parseCbrRates(payload).find((rate) => rate.code === 'JPY');
    expect(jpy?.unitValue).toBeCloseTo(0.509478, 6);
    expect(jpy?.nominal).toBe(100);
  });

  it('computes the daily change from the previous value', () => {
    const usd = parseCbrRates(payload).find((rate) => rate.code === 'USD');
    expect(usd?.change).toBeCloseTo(-0.4308, 4);
    expect(usd?.changePercent).toBeCloseTo(-0.5205, 3);
  });

  it('rejects an unexpected payload', () => {
    expect(() => parseCbrRates({ Date: '2026-12-24' })).toThrow();
    expect(() => parseCbrRates(null)).toThrow();
  });
});

describe('parseRubDay', () => {
  it('keeps positive rates and drops broken ones', () => {
    const day = parseRubDay({
      date: '2026-12-23',
      rub: { usd: 0.0121, eur: 0, broken: 'nope' },
    });
    expect(day.date).toBe('2026-12-23');
    expect(day.rub['usd']).toBeCloseTo(0.0121);
    expect(day.rub['eur']).toBeUndefined();
    expect(day.rub['broken']).toBeUndefined();
  });
});

describe('historyDates', () => {
  it('samples the window with the requested step', () => {
    expect(historyDates(30, 1)).toHaveLength(30);
    expect(historyDates(90, 7)).toHaveLength(13);
    expect(historyDates(365, 30)).toHaveLength(13);
  });

  it('starts from the latest point and does not repeat dates', () => {
    const dates = historyDates(90, 7);
    expect(dates[0]).toBe('latest');
    expect(new Set(dates).size).toBe(dates.length);
  });
});

describe('correlation', () => {
  it('measures dailies through logarithmic returns', () => {
    const points = [100, 110, 99, 108].map((value, index) => ({
      date: `2026-12-0${index + 1}`,
      value,
    }));
    expect(dailyReturns(points)).toHaveLength(3);
  });

  it('returns 1 for identical series and -1 for mirrored ones', () => {
    expect(pearson([1, 2, 3, 4], [1, 2, 3, 4])).toBeCloseTo(1, 6);
    expect(pearson([1, 2, 3, 4], [-1, -2, -3, -4])).toBeCloseTo(-1, 6);
  });

  it('returns 0 when a series does not move', () => {
    expect(pearson([1, 1, 1, 1], [1, 2, 3, 4])).toBe(0);
  });

  it('fills the diagonal with ones', () => {
    const series = [
      { code: 'USD', points: [80, 81, 79, 82].map((value, index) => ({ date: `${index}`, value })) },
      { code: 'EUR', points: [90, 91, 88, 92].map((value, index) => ({ date: `${index}`, value })) },
    ];
    const matrix = correlationMatrix(series);
    expect(matrix.codes).toEqual(['USD', 'EUR']);
    expect(matrix.values[0]?.[0]).toBe(1);
    expect(matrix.values[1]?.[1]).toBe(1);
    expect(matrix.values[0]?.[1]).toBeCloseTo(matrix.values[1]?.[0] ?? 0, 6);
  });
});

describe('FX_SNAPSHOT', () => {
  it('covers every supported currency on every day', () => {
    expect(FX_SNAPSHOT.rates).toHaveLength(CURRENCY_CODES.length);
    expect(FX_SNAPSHOT.history.length).toBeGreaterThan(20);
    for (const point of FX_SNAPSHOT.history) {
      for (const code of CURRENCY_CODES) {
        expect(point.values[code]).toBeGreaterThan(0);
      }
    }
  });

  it('keeps candles consistent', () => {
    expect(FX_SNAPSHOT.candles.length).toBeGreaterThan(10);
    for (const candle of FX_SNAPSHOT.candles) {
      expect(candle.high).toBeGreaterThanOrEqual(candle.low);
      expect(candle.time).toBeGreaterThan(0);
    }
  });
});
