import {
  DEFAULT_LOCALE,
  localeForList,
  type Locale,
} from '@revue-de-presse/addresses/editions';
import {
  publisherListFromKnownId,
  type LegacyPublisherListId,
  type PublisherListId,
} from '@revue-de-presse/addresses/publisher-lists';

export type { Locale };

/**
 * The language a list publishes in.
 *
 * A publisher names its list the way its own state file and cron job do, which
 * may still be a legacy id; the catalogue answers in canonical ids only.
 */
export function localeForPublisherList(
  list: PublisherListId | LegacyPublisherListId,
): Locale {
  return localeForList(publisherListFromKnownId(list));
}

/** Whether a list reads in the language the site served before the US edition. */
export function isDefaultLocale(
  list: PublisherListId | LegacyPublisherListId,
): boolean {
  return localeForPublisherList(list) === DEFAULT_LOCALE;
}

type LongDateOptions = { weekday?: boolean };

/**
 * A day written out in a list's own language.
 *
 * French writes the first of the month as "1er"; English writes "1" and puts
 * the weekday before the month rather than after it. Both come from Intl,
 * which differs only in the ordinal.
 */
export function longDateIn(
  locale: Locale,
  isoDate: string,
  options: LongDateOptions = {},
): string {
  const written = new Intl.DateTimeFormat(locale, {
    ...(options.weekday === true ? { weekday: 'long' as const } : {}),
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T12:00:00Z`));

  const dayOfMonth = Number(isoDate.split('-')[2]);
  if (locale === 'fr-FR' && dayOfMonth === 1) {
    return written.replace(/\b1\b/, '1er');
  }

  return written;
}

/**
 * The clock a list's readers keep, and so the clock that decides its day.
 *
 * A publisher that resolves "yesterday" on one fixed zone gives every list the
 * same day, which is right only while that zone and the list's own agree. They
 * part between midnight and dawn in Paris, when New York is still on the day
 * before, and a run that drifts into those hours would name its work for a day
 * its readers have not had.
 */
export const TIME_ZONE: Record<Locale, string> = {
  'fr-FR': 'Europe/Paris',
  'en-US': 'America/New_York',
};

/** The zone a list's day is counted in. */
export function zoneForPublisherList(
  list: PublisherListId | LegacyPublisherListId,
): string {
  return TIME_ZONE[localeForPublisherList(list)];
}

/**
 * The day before today, as that zone counts days, as YYYY-MM-DD.
 *
 * Formatting in the zone and stepping back one calendar day keeps this right
 * across a daylight-saving change, where subtracting 24 hours does not.
 */
export function yesterdayIn(timeZone: string, now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const [year, month, day] = formatter.format(now).split('-').map(Number);
  // Stepping back in UTC, not in the zone: formatting the stepped-back day in a
  // zone behind UTC would land on the day before the one meant.
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}
