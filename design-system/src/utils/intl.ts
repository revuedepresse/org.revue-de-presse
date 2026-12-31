import { t } from './i18n';
import type { Locale } from './i18n';

export type DateKind = 'shortDay' | 'longDay' | 'monthYear' | 'iso';

const DATE_OPTIONS: Record<DateKind, Intl.DateTimeFormatOptions> = {
  shortDay: { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
  longDay: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  monthYear: { month: 'long', year: 'numeric' },
  iso: { year: 'numeric', month: '2-digit', day: '2-digit' },
};

/** The zone an edition's readers mostly live in: what a page says before it knows the reader's own. */
export function homeTimeZone(locale: Locale): string {
  return locale === 'en-US' ? 'America/New_York' : 'Europe/Paris';
}

export function formatDate(date: Date, kind: DateKind, locale: Locale, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, { ...DATE_OPTIONS[kind], timeZone }).format(date);
}

export function formatCount(n: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n);
}

// Mirrors the legacy publication-date component: a 2-digit hour-minute
// stamp (24h locale, no seconds), used as the left half of the post-card
// timestamp ("HH:MM · vendredi 1 mai 2026").
// The whole number, grouped: for a figure that states what it was read from,
// where formatCount's compact form ("6,5 k") loses the reader the count.
export function formatExactCount(n: number, locale: Locale): string {
  return new Intl.NumberFormat(locale).format(n);
}

// A move, with the sign that says which way it went: a column of "+54" and
// "-46" is read at a glance, where "147" beside "101" has to be subtracted.
export function formatSigned(n: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, { signDisplay: 'exceptZero' }).format(n);
}

export function formatTime(date: Date, locale: Locale, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(date);
}

const WEEKDAY_KEYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

const MONTH_KEYS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
] as const;

export function localizedWeekdayShort(date: Date, locale: Locale): string {
  return t(`calendar.weekdays.short.${WEEKDAY_KEYS[date.getDay()]}`, undefined, locale);
}

export function localizedMonthShort(monthIndex: number, locale: Locale): string {
  return t(`calendar.months.short.${MONTH_KEYS[monthIndex]}`, undefined, locale);
}

export function localizedMonthLong(monthIndex: number, locale: Locale): string {
  return t(`calendar.months.long.${MONTH_KEYS[monthIndex]}`, undefined, locale);
}

// Legacy "Ven. 2 Avr. 2021" composition — sourced from locale.json so the
// abbreviations and casing match the legacy revue-de-presse.org rendering.
export function formatLegacyShortDay(date: Date, locale: Locale): string {
  const weekday = localizedWeekdayShort(date, locale);
  const month = localizedMonthShort(date.getMonth(), locale);
  return `${weekday} ${date.getDate()} ${month} ${date.getFullYear()}`;
}
