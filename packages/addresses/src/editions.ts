import {
  PUBLISHER_LISTS,
  publisherListFromQuery,
  type PublisherList,
  type PublisherListId,
} from './publisher-lists';
import { setTimezone } from './dates';

export type Locale = 'fr-FR' | 'en-US';

// The edition a reader reaches by saying nothing. Its addresses carry no
// prefix, so nothing published before the US edition existed has to move.
export const DEFAULT_LOCALE: Locale = 'fr-FR';

const PREFIXES: Record<Locale, string> = {
  'fr-FR': '',
  'en-US': 'en-US',
};

export function prefixForLocale(locale: Locale): string {
  return PREFIXES[locale];
}

export function localeFromPrefix(segment: string): Locale | undefined {
  if (segment === '') return DEFAULT_LOCALE;
  return (Object.keys(PREFIXES) as Locale[]).find(
    (locale) => PREFIXES[locale] !== '' && PREFIXES[locale] === segment,
  );
}

export function localeForList(id: PublisherListId): Locale {
  return PUBLISHER_LISTS.find((list) => list.id === id)?.locale ?? DEFAULT_LOCALE;
}

export function listsForLocale(locale: Locale, enabled?: boolean): PublisherList[] {
  const published = enabled === undefined ? PUBLISHER_LISTS : PUBLISHER_LISTS.filter((l) => isPublished(l.id, enabled));
  return published.filter((list) => list.locale === locale);
}

export function defaultListForLocale(locale: Locale): PublisherListId {
  const first = listsForLocale(locale)[0];
  if (first === undefined) throw new Error(`no list belongs to ${locale}`);
  return first.id;
}

// The list an address is read as naming. An address that names one of this
// edition's lists is taken at its word; one that names nothing, or names a
// list of the other edition, reads this edition's default. Without the second
// half, an address reached under one edition could answer with the other's
// publishers under this edition's headings.
export function listForEdition(locale: Locale, value: unknown): PublisherListId {
  const named = publisherListFromQuery(value);

  return localeForList(named) === locale ? named : defaultListForLocale(locale);
}

export type EditionSegments = { highlights: string; live: string; sources: string };

const SEGMENTS: Record<Locale, EditionSegments> = {
  'fr-FR': { highlights: 'actualites-du-', live: 'en-direct', sources: 'sources' },
  'en-US': { highlights: 'news-of-', live: 'live', sources: 'sources' },
};

export function segmentsFor(locale: Locale): EditionSegments {
  return SEGMENTS[locale];
}

// A dated slug reads in the edition's own language: the locale decides the
// words and their order, so en-US yields "saturday-december-26-2026" where
// fr-FR yields "samedi-26-decembre-2026".
export function localizeDateIn(date: string, locale: Locale): string {
  const event = setTimezone(new Date(date));
  const diacritics = /[\u0300-\u036f]/g;
  return event
    .toLocaleDateString(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
    .normalize('NFD')
    .replace(diacritics, '')
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/\s+/g, '-');
}

const RANKING_SEGMENTS: Record<Locale, Record<string, string>> = {
  'fr-FR': { 'first-sighting': 'premiere-mesure', 'end-of-day': 'fin-de-journee' },
  'en-US': { 'first-sighting': 'first-measure', 'end-of-day': 'end-of-day' },
};

export function rankingSegment(ranking: string, locale: Locale): string {
  return RANKING_SEGMENTS[locale][ranking] ?? ranking;
}

// An edition is built in the open but stays out of the site until it is
// ready: the flag gates what readers and crawlers can reach, so unfinished
// work can be merged without being published.
export function usEditionEnabled(): boolean {
  return process.env.NUXT_PUBLIC_US_EDITION_ENABLED === 'true';
}

export function isPublished(id: PublisherListId, enabled: boolean = usEditionEnabled()): boolean {
  return localeForList(id) === DEFAULT_LOCALE || enabled;
}

export function publishedLists(enabled: boolean = usEditionEnabled()): PublisherList[] {
  return PUBLISHER_LISTS.filter((list) => isPublished(list.id, enabled));
}
