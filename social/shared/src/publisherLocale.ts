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
