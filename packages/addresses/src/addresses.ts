// Every address the site publishes for a day's top 10, in one place.
//
// A day can be read six ways — three publisher lists, two rankings — and from
// this change on, each of those six has two representations: the HTML page and
// its Markdown variant. Twelve addresses per day, built by four consumers (the
// page's <head>, the Markdown route's canonical header, the sitemap and
// llms.txt). They are built here so the four cannot disagree.
//
// Pure TS, no Vue/Nuxt deps: nuxt.config.ts reaches this through
// sitemap/build-urls.ts.

import { dateFromYmd, formatYmd, setTimezone } from './dates';
import {
  firstDayOf,
  listFromSlug,
  publisherListFromQuery,
  slugForList,
  type PublisherListId, isDefaultList } from './publisher-lists';
import {
  DEFAULT_RANKING,
  defaultRankingSlug,
  rankingFromSlug,
  type RankingChoice,
} from './rankings';

// The origin the site publishes under. Absolute addresses are built from it,
// so a local or preview build that keeps the production origin links visitors
// straight back to production: navigation leaves the environment under test.
import { DEFAULT_LOCALE, defaultListForLocale, editionHome, editionRoot, listForEdition, localeForList, localeFromPrefix, localizeDateIn, pageForSegment, pathForPage, rankingFromSegment, rankingSegment, segmentsFor, type Locale } from './editions';

export const PRODUCTION_ORIGIN = 'https://revue-de-presse.org';

// The segment that names a list's edition, empty for the French one. Every
// address a list appears in carries it, so two editions can each have a
// default list without their addresses colliding.
export const editionPrefix = (list: PublisherListId): string =>
  editionRoot(localeForList(list));

// Splits a leading edition segment off a path. A path naming no edition
// reads as the default one.
export const splitEdition = (path: string): { locale: Locale; rest: string } => {
  const match = /^\/([^/]+)(\/.*|)$/.exec(path);
  const head = match?.[1];
  if (head !== undefined) {
    const locale = localeFromPrefix(head);
    if (locale !== undefined) {
      const tail = match?.[2] ?? '';
      return { locale, rest: tail === '' ? '/' : tail };
    }
  }
  return { locale: DEFAULT_LOCALE, rest: path };
};

export const normalizeOrigin = (value: string | undefined): string => {
  const given = (value ?? '').trim().replace(/\/+$/, '');

  return given === '' ? PRODUCTION_ORIGIN : given;
};

export const SITE_ORIGIN = normalizeOrigin(process.env.NUXT_PUBLIC_SITE_ORIGIN);

export const HIGHLIGHTS_PATH_PREFIX = '/actualites-du-';

// The day still in progress, ranked on the counts collection has gathered so
// far. It is deliberately not a dated address: a dated address names a day that
// has settled, and this one's content changes under the reader. It is kept out
// of the sitemap and asks not to be indexed for the same reason.
export const LIVE_PATH = '/en-direct';

export const liveUrl = (): string => `${SITE_ORIGIN}${LIVE_PATH}`;

// The extension the agent-readiness specification settles on: "Append `.md` to
// the page path." Not `.markdown`, not `.html.md`.
export const MARKDOWN_SUFFIX = '.md';

export const MARKDOWN_CONTENT_TYPE = 'text/markdown; charset=utf-8';

// The site's own ?classement= value for the ranking the API applies by
// default. The default is spelled by its absence in an address, so that a day
// read the ordinary way has exactly one URL rather than two for one ranking.
const DEFAULT_RANKING_QUERY: RankingChoice['id'] = defaultRankingSlug(DEFAULT_RANKING);

export type DayVariant = {
  day: string;
  list: PublisherListId;
  // The site's ?classement= value, or undefined for the default ranking.
  ranking?: RankingChoice['id'];
};

// "2026-12-11" -> "jeudi-11-decembre-2026", as the site has always written it.
export const localizeDate = (date: string): string => {
  const event = setTimezone(new Date(date));
  const diacritics = /[̀-ͯ]/g;
  return event
    .toLocaleDateString('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
    .normalize('NFD')
    .replace(diacritics, '')
    .replace(/\s/g, '-');
};

// The segments that name a variant, list first. Both dimensions are spelled
// only when they are not the default. The two vocabularies are disjoint, so
// the order is recoverable from the values alone.
export const variantPath = (variant: DayVariant): string => {
  const segments: string[] = [];
  const list = slugForList(variant.list);
  if (list !== '') segments.push(list);
  if (variant.ranking !== undefined && variant.ranking !== DEFAULT_RANKING_QUERY) {
    segments.push(rankingSegment(variant.ranking, localeForList(variant.list)));
  }
  return segments.length > 0 ? `/${segments.join('/')}` : '';
};

// The retired query spelling, for the redirect that retires it. Coercing, as
// the query form always was: an unreadable value falls back to the default
// rather than refusing. Accepts a list named by its slug or by its id.
export const legacyVariantFromQuery = (
  query: Record<string, unknown>,
): { list: PublisherListId; ranking: RankingChoice['id'] | undefined } => {
  const liste = typeof query.liste === 'string' ? query.liste : undefined;
  const classement = typeof query.classement === 'string' ? query.classement : undefined;
  const list = (liste !== undefined ? listFromSlug(liste) : undefined) ?? publisherListFromQuery(liste);
  const ranking = classement !== undefined ? rankingFromSlug(classement) : undefined;
  return { list, ranking: ranking === DEFAULT_RANKING_QUERY ? undefined : ranking };
};

// "/2026-12-11/actualites-du-jeudi-11-decembre-2026" — no query, no origin.
export const datedPath = (day: string, list: PublisherListId = defaultListForLocale(DEFAULT_LOCALE)): string => {
  const locale = localeForList(list);
  return `${editionPrefix(list)}/${day}/${segmentsFor(locale).highlights}${localizeDateIn(day, locale)}`;
};

export const htmlPathFor = (variant: DayVariant): string =>
  `${datedPath(variant.day, variant.list)}${variantPath(variant)}`;

// `.md` ends the whole address, after the variant segments.
export const markdownPathFor = (variant: DayVariant): string =>
  `${datedPath(variant.day, variant.list)}${variantPath(variant)}${MARKDOWN_SUFFIX}`;

export const htmlUrlFor = (variant: DayVariant): string =>
  `${SITE_ORIGIN}${htmlPathFor(variant)}`;

export const markdownUrlFor = (variant: DayVariant): string =>
  `${SITE_ORIGIN}${markdownPathFor(variant)}`;

// The HTML address a Markdown variant names as canonical: the same day, the
// same list and the same ranking. Pointing all six variants at one bare URL
// would have four of them claiming to be duplicates of a page showing a
// different list or a different ranking, which is a hint a search engine is
// entitled to ignore — and ignoring it is exactly the duplicate-indexing this
// is here to prevent.
export const canonicalForMarkdown = (variant: DayVariant): string => htmlUrlFor(variant);

// A dated page's own canonical: itself, with a default-valued parameter
// normalised away so ?classement=fin-de-journee and the bare address are not
// two pages. AppShell.vue already reasons this way; this emits it.
export const canonicalForHtml = (variant: DayVariant): string => htmlUrlFor(variant);

// The home page's canonical: itself, for the list and the ranking it opens on.
// Any other reading it is asked for by query is the dated page showing that
// reading, which has an address of its own.
export const canonicalForHome = (variant: DayVariant): string =>
  variantPath(variant) === ''
    ? `${SITE_ORIGIN}${editionHome(localeForList(variant.list))}`
    : htmlUrlFor(variant);

// The sources page, one address per roster, spelled and defaulted the way a
// dated reading spells its list. No ranking segment: a roster has none.
// The day in progress, one address per roster. It names no day and no ranking.
export const livePath = (list: PublisherListId): string => {
  const slug = slugForList(list);
  const base = `${editionPrefix(list)}/${segmentsFor(localeForList(list)).live}`;
  return slug === '' ? base : `${base}/${slug}`;
};

export const liveUrlFor = (list: PublisherListId): string => `${SITE_ORIGIN}${livePath(list)}`;

// Reads a live address back, or undefined when the path names no roster this
// site has. Strict, as parseSourcesPath is.
export const parseLivePath = (path: string): { list: PublisherListId } | undefined => {
  const { locale, rest: afterEdition } = splitEdition(path);
  const live = `/${segmentsFor(locale).live}`;
  if (afterEdition === live) return { list: defaultListForLocale(locale) };
  if (!afterEdition.startsWith(`${live}/`)) return undefined;

  const rest = afterEdition.slice(live.length + 1);
  if (rest === '' || rest.includes('/')) return undefined;

  const list = listFromSlug(rest);
  return list === undefined || localeForList(list) !== locale ? undefined : { list };
};

export const SOURCES_PATH_PREFIX = '/sources';

export const sourcesPath = (list: PublisherListId): string => {
  const slug = slugForList(list);
  const base = `${editionPrefix(list)}${SOURCES_PATH_PREFIX}`;
  return slug === '' ? base : `${base}/${slug}`;
};

export const sourcesUrlFor = (list: PublisherListId): string =>
  `${SITE_ORIGIN}${sourcesPath(list)}`;

// Reads a sources address back, or undefined when the path names no roster
// this site has. Strict, as parseDatedPath is.
export const parseSourcesPath = (path: string): { list: PublisherListId } | undefined => {
  const { locale, rest: afterEdition } = splitEdition(path);
  if (afterEdition === SOURCES_PATH_PREFIX) return { list: defaultListForLocale(locale) };
  if (!afterEdition.startsWith(`${SOURCES_PATH_PREFIX}/`)) return undefined;

  const rest = afterEdition.slice(SOURCES_PATH_PREFIX.length + 1);
  if (rest === '' || rest.includes('/')) return undefined;

  const list = listFromSlug(rest);
  return list === undefined ? undefined : { list };
};

// Reads a day's path back. Returns undefined when the path is not a dated
// address, so a caller can tell "not mine" from "mine but malformed".
// True when the calendar actually has this day: "2026-02-31" parses as a date
// and rolls forward to 3 March, so a shape check alone is not enough.
export const dayIsReal = (day: string): boolean => {
  const parsed = new Date(`${day}T00:00:00`);
  return !Number.isNaN(parsed.getTime()) && formatYmd(parsed) === day;
};

export const parseDatedPath = (
  path: string,
):
  | {
      day: string;
      localizedDate: string;
      markdown: boolean;
      list: PublisherListId;
      ranking: RankingChoice['id'] | undefined;
    }
  | undefined => {
  // The suffix comes off first: a final segment otherwise matches
  // `coop-medias.md` whole and the reading is read as an unknown list.
  const markdown = path.endsWith(MARKDOWN_SUFFIX);
  const withoutSuffix = markdown ? path.slice(0, -MARKDOWN_SUFFIX.length) : path;

  const { locale, rest: afterEdition } = splitEdition(withoutSuffix);
  const highlights = segmentsFor(locale).highlights;
  const dated = new RegExp(`^/(\\d{4}-\\d{2}-\\d{2})/${highlights}([^/?#]+)((?:/[^/?#]+)*)$`);
  const m = dated.exec(afterEdition);
  if (!m) return undefined;
  const [, day, localizedDate, rest] = m;
  if (!day || !localizedDate) return undefined;
  if (!dayIsReal(day)) return undefined;

  const segments = (rest ?? '').split('/').filter((segment) => segment !== '');
  let list: PublisherListId = defaultListForLocale(locale);
  let ranking: RankingChoice['id'] | undefined;

  // At most one segment per dimension, list before ranking, each a slug that
  // is not a default. Anything else is not an address this site emits.
  for (const segment of segments) {
    const asList = listFromSlug(segment);
    if (asList !== undefined) {
      if (!isDefaultList(list) || ranking !== undefined) return undefined;
      list = asList;
      continue;
    }
    const asRanking = rankingFromSegment(segment, locale);
    if (asRanking === undefined || asRanking === DEFAULT_RANKING_QUERY) return undefined;
    if (ranking !== undefined) return undefined;
    ranking = asRanking;
  }

  return { day, localizedDate, markdown, list, ranking };
};

// True when the path names the day it says it names. The sitemap advertises
// these addresses, so the route has to accept exactly what the builder emits
// and nothing else — a Markdown URL in the sitemap that the route rejects is a
// published 404.
export const datedPathIsWellFormed = (path: string): boolean => {
  const parsed = parseDatedPath(path);
  if (!parsed) return false;
  const day = new Date(`${parsed.day}T00:00:00`);
  if (Number.isNaN(day.getTime()) || formatYmd(day) !== parsed.day) return false;
  return parsed.localizedDate === localizeDateIn(parsed.day, localeForList(parsed.list));
};

export type ArchiveMonth = { month: string; list: PublisherListId };

const monthOf = (date: Date): string => formatYmd(date).slice(0, 7);

// "/fr-FR/archives/2026-05", then the list when it is not the edition's default.
export const archivePath = ({ month, list }: ArchiveMonth): string => {
  const slug = slugForList(list);
  const base = `${editionPrefix(list)}/${segmentsFor(localeForList(list)).archive}/${month}`;
  return slug === '' ? base : `${base}/${slug}`;
};

// Reads an archive address back. Strict, as parseSourcesPath is; whether the
// list had started by that month is archiveMonths' to say.
export const parseArchivePath = (path: string): ArchiveMonth | undefined => {
  const { locale, rest } = splitEdition(path);
  const read = new RegExp(
    `^/${segmentsFor(locale).archive}/(\\d{4}-(?:0[1-9]|1[0-2]))(?:/([^/]+))?$`,
  ).exec(rest);
  const month = read?.[1];
  if (month === undefined) return undefined;

  const slug = read?.[2];
  const list = slug === undefined ? defaultListForLocale(locale) : listFromSlug(slug);
  if (list === undefined || localeForList(list) !== locale) return undefined;
  return { month, list };
};

// Every month a list has a settled day in, oldest first. `until` is the last
// settled day.
export const archiveMonths = (list: PublisherListId, until: Date): string[] => {
  const first = firstDayOf(list);
  const months: string[] = [];
  for (
    let at = new Date(first.getFullYear(), first.getMonth(), 1);
    at.getTime() <= until.getTime();
    at = new Date(at.getFullYear(), at.getMonth() + 1, 1)
  ) {
    months.push(monthOf(at));
  }
  return months;
};

// The settled days of one month, oldest first.
export const archiveDays = ({ month, list }: ArchiveMonth, until: Date): string[] => {
  const first = formatYmd(firstDayOf(list));
  const last = formatYmd(until);
  return Array.from({ length: 31 }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`).filter(
    (day) => dayIsReal(day) && day >= first && day <= last,
  );
};

// The same page in the other edition, for the edition switch.
//
// Every page with a name of its own is carried across by that name, so a
// reader who switches stays where they were. A dated highlights address is
// carried across too: its day, list and ranking sit in segments this module
// reads back, so the same day is answered on the list the target edition
// publishes — a list belongs to one edition only, so the source list never
// crosses — spelled in that edition's own words. The one guard is the
// list's first day: a day the other edition never collected has no page
// there, and the switch answers its home page rather than land on a day
// that does not exist.
export const counterpartPath = (path: string, target: Locale): string => {
  const { locale, rest } = splitEdition(path);

  if (locale === target) {
    return path;
  }

  const home = editionHome(target);
  const head = rest.replace(/^\//, '').split('/')[0] ?? '';

  if (head === '') {
    return home;
  }

  const dated = parseDatedPath(path);
  if (dated !== undefined) {
    const list = listForEdition(target, dated.list);
    const day = dateFromYmd(dated.day);
    if (day === undefined || day.getTime() < firstDayOf(list).getTime()) {
      return home;
    }
    const variant: DayVariant = { day: dated.day, list };
    if (dated.ranking !== undefined) variant.ranking = dated.ranking;
    return dated.markdown ? markdownPathFor(variant) : htmlPathFor(variant);
  }

  const archive = parseArchivePath(path);
  if (archive !== undefined) {
    const list = listForEdition(target, archive.list);
    return archive.month < monthOf(firstDayOf(list)) ? home : archivePath({ month: archive.month, list });
  }

  const page = pageForSegment(head, locale);

  return page === undefined ? home : pathForPage(page, target);
};
