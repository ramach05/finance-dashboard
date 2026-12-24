export const MINOR_PER_UNIT = 100;

const moneyFormatters = new Map<string, Intl.NumberFormat>();
const compactFormatters = new Map<string, Intl.NumberFormat>();

export function minorToUnits(minor: number): number {
  return minor / MINOR_PER_UNIT;
}

function moneyFormatter(currency: string): Intl.NumberFormat {
  let formatter = moneyFormatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    moneyFormatters.set(currency, formatter);
  }
  return formatter;
}

function compactFormatter(currency: string): Intl.NumberFormat {
  let formatter = compactFormatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    });
    compactFormatters.set(currency, formatter);
  }
  return formatter;
}

export function formatMoney(minor: number, currency = 'RUB'): string {
  return moneyFormatter(currency).format(minor / MINOR_PER_UNIT);
}

export function formatMoneyCompact(minor: number, currency = 'RUB'): string {
  return compactFormatter(currency).format(minor / MINOR_PER_UNIT);
}

export function formatSignedMoney(minor: number, currency = 'RUB'): string {
  const formatted = formatMoney(Math.abs(minor), currency);
  if (minor > 0) {
    return `+${formatted}`;
  }
  if (minor < 0) {
    return `-${formatted}`;
  }
  return formatted;
}

export function parseAmountToMinor(value: string | number): number | null {
  if (typeof value === 'string' && value.trim() === '') {
    return null;
  }
  const normalized = typeof value === 'string' ? value.replace(',', '.').trim() : value;
  const units = Number(normalized);
  if (!Number.isFinite(units)) {
    return null;
  }
  const minor = Math.round(units * MINOR_PER_UNIT);
  return Number.isSafeInteger(minor) ? minor : null;
}
