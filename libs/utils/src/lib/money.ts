export const MINOR_PER_UNIT = 100;

export function minorToUnits(minor: number): number {
  return minor / MINOR_PER_UNIT;
}

export function formatMoney(minor: number, currency = 'RUB'): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / MINOR_PER_UNIT);
}

export function formatMoneyCompact(minor: number, currency = 'RUB'): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(minor / MINOR_PER_UNIT);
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
