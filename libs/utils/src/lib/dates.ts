const monthShort = new Intl.DateTimeFormat('ru-RU', { month: 'short', timeZone: 'UTC' });
const dayShort = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});
const dateTime = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const percentFormatter = new Intl.NumberFormat('ru-RU', {
  style: 'percent',
  maximumFractionDigits: 1,
});

const withoutTrailingDot = (value: string): string => value.replace(/\.$/, '');

/** Короткая подпись месяца для оси: «янв 26». */
export function formatMonthLabel(key: string): string {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, 1));
  return `${withoutTrailingDot(monthShort.format(date))} ${String(year).slice(-2)}`;
}

/** Компактная дата для таблиц: «21 дек. 2026 г.» заменяется на «21 дек 2026». */
export function formatDate(iso: string): string {
  return dayShort
    .format(new Date(iso))
    .replace(/\s*г\.$/, '')
    .replace(/\./g, '');
}

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

export function formatPercent(share: number): string {
  return percentFormatter.format(share / 100);
}

export function startOfMonthIso(date: Date): string {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)).toISOString();
}
