export const CURRENCY_CODES = ['USD', 'EUR', 'CNY', 'GBP', 'JPY', 'TRY', 'KZT', 'BYN'] as const;

export type CurrencyCode = (typeof CURRENCY_CODES)[number];

export const CURRENCY_COLORS: Record<CurrencyCode, string> = {
  USD: '#6366f1',
  EUR: '#0ea5e9',
  CNY: '#f59e0b',
  GBP: '#a855f7',
  JPY: '#14b8a6',
  TRY: '#ef4444',
  KZT: '#64748b',
  BYN: '#84cc16',
};

export type FxRangeDays = 30 | 90 | 365;

export interface CurrencyRate {
  code: CurrencyCode;
  name: string;
  nominal: number;
  /** Стоимость номинала в рублях, как публикует ЦБ. */
  value: number;
  /** Стоимость одной единицы валюты в рублях. */
  unitValue: number;
  previous: number;
  change: number;
  changePercent: number;
}

export interface FxPoint {
  date: string;
  value: number;
}

export interface FxHistory {
  code: string;
  points: FxPoint[];
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface CryptoQuote {
  id: string;
  symbol: string;
  name: string;
  price: number;
  change24h: number;
}

export interface FxSnapshotPoint {
  date: string;
  values: Record<string, number>;
}

export interface FxSnapshot {
  date: string;
  rates: CurrencyRate[];
  history: FxSnapshotPoint[];
  crypto: CryptoQuote[];
  candles: Candle[];
}
