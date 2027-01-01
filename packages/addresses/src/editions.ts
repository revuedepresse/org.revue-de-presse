import {
  PUBLISHER_LISTS,
  publisherListFromQuery,
  type PublisherList,
  type PublisherListId,
} from './publisher-lists';
import { setTimezone } from './dates';
import { RANKING_CHOICES, type RankingChoice } from './rankings';

export type Locale = 'fr-FR' | 'en-US';

// The edition an address belongs to when it names none.
export const DEFAULT_LOCALE: Locale = 'fr-FR';

// The prefix each edition is read under, once the edition work is live.
const PREFIXES: Record<Locale, string> = {
  'fr-FR': 'fr-FR',
  'en-US': 'en-US',
};

/**
 * The prefix segment an address is built with, '' for none.
 *
 * Reading a prefix is not gated — `localeFromPrefix` knows 'fr-FR' whatever
 * the flag says — so an address already published goes on being understood.
 * Writing one is: until the flag is set, the French edition builds the
 * addresses the site has always served.
 */
export function prefixForLocale(locale: Locale, enabled: boolean = usEditionEnabled()): string {
  if (locale === DEFAULT_LOCALE && !enabled) return '';
  return PREFIXES[locale];
}

/** The same, ready to put in front of a path: '' or '/fr-FR'. */
export function editionRoot(locale: Locale, enabled: boolean = usEditionEnabled()): string {
  const prefix = prefixForLocale(locale, enabled);
  return prefix === '' ? '' : `/${prefix}`;
}

/** The address an edition is read from the top at: '/' or '/fr-FR'. */
export function editionHome(locale: Locale, enabled: boolean = usEditionEnabled()): string {
  return editionRoot(locale, enabled) || '/';
}

export function localeFromPrefix(segment: string): Locale | undefined {
  if (segment === '') return DEFAULT_LOCALE;
  return (Object.keys(PREFIXES) as Locale[]).find((locale) => PREFIXES[locale] === segment);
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

// The list an address names, read against its edition: another edition's
// list, or none, reads this edition's default.
export function listForEdition(locale: Locale, value: unknown): PublisherListId {
  const named = publisherListFromQuery(value);

  return localeForList(named) === locale ? named : defaultListForLocale(locale);
}

export type EditionSegments = {
  highlights: string;
  /** What the year is written after: the review of a year, per edition. */
  review: string;
  /** What the months of the archive are filed under. */
  archive: string;
  live: string;
  newsletter: string;
  sources: string;
  legal: string;
  terms: string;
  contact: string;
  support: string;
  accessibility: string;
  sitemap: string;
};

// Every address the site offers, in the words of the edition that serves it.
// One table, so an edition cannot acquire a page in one place and lack its
// address in another.
const SEGMENTS: Record<Locale, EditionSegments> = {
  'fr-FR': {
    highlights: 'actualites-du-',
    review: 'revue-de-l-annee-',
    archive: 'archives',
    live: 'en-direct',
    newsletter: 'lettre-quotidienne',
    sources: 'sources',
    legal: 'mentions-legales',
    terms: 'conditions-utilisation',
    contact: 'nous-contacter',
    support: 'nous-soutenir',
    accessibility: 'accessibilite',
    sitemap: 'plan-du-site',
  },
  'en-US': {
    highlights: 'news-of-',
    review: 'year-in-review-',
    archive: 'archive',
    live: 'live',
    newsletter: 'daily-newsletter',
    sources: 'sources',
    legal: 'legal-notice',
    terms: 'terms-of-use',
    contact: 'contact-us',
    support: 'support-us',
    accessibility: 'accessibility',
    sitemap: 'sitemap',
  },
};

// The pages that exist in every edition under a name of their own, each
// edition spelling the name itself. The Coop-médias letter is deliberately
// absent: it exists in the French edition only, so no counterpart carries a
// reader to it.
export type EditionPage = keyof Omit<EditionSegments, 'highlights' | 'review' | 'archive'>;

export function pathForPage(
  page: EditionPage,
  locale: Locale,
  enabled: boolean = usEditionEnabled(),
): string {
  return `${editionRoot(locale, enabled)}/${SEGMENTS[locale][page]}`;
}

// Which page an address names in its own edition, if any. The inverse of
// pathForPage, and what lets one address be carried to another edition.
export function pageForSegment(segment: string, locale: Locale): EditionPage | undefined {
  const segments = SEGMENTS[locale];

  return (Object.keys(segments) as (keyof EditionSegments)[]).find(
    (page): page is EditionPage =>
      page !== 'highlights' &&
      page !== 'review' &&
      page !== 'archive' &&
      segments[page] === segment,
  );
}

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

const RANKING_SEGMENTS: Record<Locale, Record<RankingChoice['id'], string>> = {
  'fr-FR': { 'premiere-mesure': 'premiere-mesure', 'fin-de-journee': 'fin-de-journee' },
  'en-US': { 'premiere-mesure': 'first-measure', 'fin-de-journee': 'end-of-day' },
};

export function rankingSegment(ranking: RankingChoice['id'], locale: Locale): string {
  return RANKING_SEGMENTS[locale][ranking];
}

// What a reading is called, in the words of the edition naming it. The French
// labels are the picker's own, so the two cannot drift; English has no picker
// entry to borrow from.
const ENGLISH_RANKING_LABELS: Record<RankingChoice['id'], string> = {
  'fin-de-journee': 'End of day',
  'premiere-mesure': 'First measure',
};

export function rankingLabelIn(ranking: RankingChoice['id'], locale: Locale): string {
  if (locale === 'en-US') return ENGLISH_RANKING_LABELS[ranking];

  return RANKING_CHOICES.find((choice) => choice.id === ranking)?.label ?? ranking;
}

/**
 * The reading a segment names, or undefined when it names none.
 *
 * Every edition reads the French spelling, whatever its own is: those are the
 * addresses the English edition published before it had English ones, and a
 * reader who follows one has to arrive somewhere the redirect can send on.
 */
export function rankingFromSegment(
  segment: string,
  locale: Locale,
): RankingChoice['id'] | undefined {
  const entries = Object.entries(RANKING_SEGMENTS[locale]) as [RankingChoice['id'], string][];
  const spelled = entries.find(([, spelling]) => spelling === segment);
  if (spelled !== undefined) return spelled[0];
  return RANKING_CHOICES.some((choice) => choice.id === segment)
    ? (segment as RankingChoice['id'])
    : undefined;
}

// An edition is built in the open but stays out of the site until it is
// ready: the flag gates what readers and crawlers can reach, so unfinished
// work can be merged without being published.
// What the app has told us, when it has. The environment is the fallback,
// and on a browser there is no environment to fall back to: left to it, the
// client would read the flag as off and strip the prefix the server drew.
let told: boolean | undefined;

/** Tell the package what the flag is; undefined hands it back to the environment. */
export function setUsEditionEnabled(enabled: boolean | undefined): void {
  told = enabled;
}

export function usEditionEnabled(): boolean {
  if (told !== undefined) return told;
  return process.env.NUXT_PUBLIC_US_EDITION_ENABLED === 'true';
}

export function isPublished(id: PublisherListId, enabled: boolean = usEditionEnabled()): boolean {
  return localeForList(id) === DEFAULT_LOCALE || enabled;
}

export function publishedLists(enabled: boolean = usEditionEnabled()): PublisherList[] {
  return PUBLISHER_LISTS.filter((list) => isPublished(list.id, enabled));
}
