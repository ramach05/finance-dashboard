import {
  CURRENCY_CODES,
  type Candle,
  type CryptoQuote,
  type CurrencyRate,
  type FxHistory,
} from './fx-models';

const CBR_URL = 'https://www.cbr-xml-daily.ru/daily_json.js';
const CURRENCY_API = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@';
const COINGECKO = 'https://api.coingecko.com/api/v3';

const DAY_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const LATEST_CACHE_TTL_MS = 60 * 60 * 1000;

export interface RubDay {
  date: string;
  rub: Record<string, number>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function numberField(source: Record<string, unknown>, key: string): number | null {
  const value = source[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function getJson(url: string, timeout = 9000): Promise<unknown> {
  return fetch(url, {
    signal: AbortSignal.timeout(timeout),
    headers: { Accept: 'application/json' },
  }).then((response) => {
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.json() as Promise<unknown>;
  });
}

/** Приводит ответ ЦБ к курсу за одну единицу валюты: у йены и некоторых валют номинал 10 или 100. */
export function parseCbrRates(payload: unknown): CurrencyRate[] {
  if (!isRecord(payload) || !isRecord(payload['Valute'])) {
    throw new Error('Курсы ЦБ: неожиданный ответ');
  }
  const valute = payload['Valute'];
  return CURRENCY_CODES.flatMap((code) => {
    const raw = valute[code];
    if (!isRecord(raw)) {
      return [];
    }
    const value = numberField(raw, 'Value');
    if (value === null || value <= 0) {
      return [];
    }
    const nominalRaw = numberField(raw, 'Nominal');
    const nominal = nominalRaw !== null && nominalRaw > 0 ? nominalRaw : 1;
    const previousValue = numberField(raw, 'Previous') ?? value;
    const unitValue = value / nominal;
    const previous = previousValue / nominal;
    const change = unitValue - previous;
    return [
      {
        code,
        name: typeof raw['Name'] === 'string' ? raw['Name'] : code,
        nominal,
        value,
        unitValue,
        previous,
        change,
        changePercent: previous > 0 ? (change / previous) * 100 : 0,
      },
    ];
  });
}

export async function fetchCbrRates(): Promise<{ date: string; rates: CurrencyRate[] }> {
  const payload = await getJson(CBR_URL);
  if (!isRecord(payload) || typeof payload['Date'] !== 'string') {
    throw new Error('Курсы ЦБ: неожиданный ответ');
  }
  return { date: payload['Date'], rates: parseCbrRates(payload) };
}

/** Разбирает дневную таблицу курсов к рублю: 1 RUB = value единиц валюты. */
export function parseRubDay(payload: unknown): RubDay {
  if (!isRecord(payload) || !isRecord(payload['rub']) || typeof payload['date'] !== 'string') {
    throw new Error('Курсы: неожиданный ответ');
  }
  const rub: Record<string, number> = {};
  for (const [code, value] of Object.entries(payload['rub'])) {
    if (typeof value === 'number' && value > 0) {
      rub[code] = value;
    }
  }
  return { date: payload['date'], rub };
}

export async function fetchRubDay(date: string): Promise<RubDay> {
  const path = date === 'latest' ? 'latest' : date;
  const payload = await getJson(`${CURRENCY_API}${path}/v1/currencies/rub.min.json`);
  return parseRubDay(payload);
}

interface CachedDay {
  at: number;
  date: string;
  rub: Record<string, number>;
}

function readDay(key: string, ttl: number): CachedDay | null {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !isRecord(parsed['rub'])) {
      return null;
    }
    const at = numberField(parsed, 'at');
    if (at === null || Date.now() - at > ttl) {
      return null;
    }
    return {
      at,
      date: typeof parsed['date'] === 'string' ? parsed['date'] : '',
      rub: parsed['rub'] as Record<string, number>,
    };
  } catch {
    return null;
  }
}

function writeDay(key: string, day: CachedDay): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(day));
  } catch {
    /* приватный режим и переполнение хранилища не мешают загрузке */
  }
}

async function loadDay(date: string): Promise<RubDay | null> {
  const key = date === 'latest' ? 'fd.fx.latest' : `fd.fx.day.${date}`;
  const ttl = date === 'latest' ? LATEST_CACHE_TTL_MS : DAY_CACHE_TTL_MS;
  const fresh = readDay(key, ttl);
  if (fresh) {
    return { date: fresh.date, rub: fresh.rub };
  }
  try {
    const day = await fetchRubDay(date);
    writeDay(key, { at: Date.now(), ...day });
    return day;
  } catch {
    const stale = readDay(key, Number.POSITIVE_INFINITY);
    return stale ? { date: stale.date, rub: stale.rub } : null;
  }
}

function isoDaysAgo(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

export function historyDates(days: number, step: number): string[] {
  const dates = ['latest'];
  for (let offset = step; offset < days; offset += step) {
    dates.push(isoDaysAgo(offset));
  }
  return dates;
}

async function mapWithLimit<T, R>(
  items: T[],
  limit: number,
  load: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const worker = async (): Promise<void> => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      const item = items[index];
      if (item !== undefined) {
        results[index] = await load(item);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** История курсов к рублю; точки берутся только там, где есть все запрошенные валюты. */
export async function fetchFxHistory(
  codes: readonly string[],
  days: number,
  step: number,
): Promise<FxHistory[]> {
  const loaded = await mapWithLimit(historyDates(days, step), 6, loadDay);
  const byDate = new Map<string, RubDay>();
  for (const day of loaded) {
    if (day && day.date) {
      byDate.set(day.date, day);
    }
  }
  const sortedDays = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const usable = sortedDays.filter((day) =>
    codes.every((code) => {
      const value = day.rub[code.toLowerCase()];
      return typeof value === 'number' && value > 0;
    }),
  );
  return codes.map((code) => ({
    code,
    points: usable.map((day) => ({ date: day.date, value: 1 / day.rub[code.toLowerCase()] })),
  }));
}

export async function fetchCryptoQuotes(): Promise<CryptoQuote[]> {
  const payload = await getJson(
    `${COINGECKO}/coins/markets?vs_currency=rub&ids=bitcoin,ethereum&price_change_percentage=24h`,
  );
  if (!Array.isArray(payload)) {
    throw new Error('Криптовалюта: неожиданный ответ');
  }
  return payload.flatMap((item) => {
    if (!isRecord(item) || typeof item['id'] !== 'string') {
      return [];
    }
    const price = numberField(item, 'current_price');
    if (price === null) {
      return [];
    }
    const change = numberField(item, 'price_change_percentage_24h');
    return [
      {
        id: item['id'],
        symbol: typeof item['symbol'] === 'string' ? item['symbol'].toUpperCase() : item['id'],
        name: typeof item['name'] === 'string' ? item['name'] : item['id'],
        price,
        change24h: change ?? 0,
      },
    ];
  });
}

export async function fetchCandles(days: number): Promise<Candle[]> {
  const payload = await getJson(`${COINGECKO}/coins/bitcoin/ohlc?vs_currency=rub&days=${days}`);
  if (!Array.isArray(payload)) {
    throw new Error('Свечи: неожиданный ответ');
  }
  return payload.flatMap((row) => {
    if (!Array.isArray(row) || row.length < 5) {
      return [];
    }
    const [time, open, high, low, close] = row as unknown[];
    if (
      typeof time !== 'number' ||
      typeof open !== 'number' ||
      typeof high !== 'number' ||
      typeof low !== 'number' ||
      typeof close !== 'number'
    ) {
      return [];
    }
    return [{ time, open, high, low, close }];
  });
}
