// Pure TS — no Vue/Nuxt deps — so nuxt.config.ts can import this directly.
// Mirrors legacy/mixins/date.ts, legacy/mixins/api.ts (HIGHLIGHTS_PATH_PREFIX,
// localizeDate), and legacy/nuxt.config.ts lines 72-107 (days()).
//
// Timezone note: localizeDate uses the runtime's resolved timezone. On Netlify
// (UTC) the human-readable suffix renders in UTC, matching legacy build-time
// behaviour. Pin it in utils/dates.ts if drift is observed in production.

import { PUBLISHER_LISTS, PUBLISHER_LIST_IDS, isDefaultList } from '../utils/publisher-lists';
import {
  DEFAULT_LOCALE,
  archiveDays,
  archiveMonths,
  archivePath,
  editionHome,
  isPublished,
  localeForList,
  pathForPage,
  publishedLists,
  type EditionPage,
} from '@revue-de-presse/addresses';
import { formatYmd, now, setTimezone, yesterday } from '../utils/dates';
import { RANKING_CHOICES, type RankingChoice } from '../utils/rankings';
import {
  HIGHLIGHTS_PATH_PREFIX,
  htmlPathFor,
  localizeDate,
  sourcesPath,
  variantPath,
  yearReviewHtmlPathFor,
  yearReviewMarkdownPathFor,
  type YearReviewVariant,
} from '../utils/addresses';
import { YEAR_REVIEWS } from '../utils/year-reviews';
import { parseDatedPath } from '../utils/addresses';
import { parseReviewPath } from '../utils/review-path';
import { reviewSitemapAddresses } from './review-urls';
import { reviewSourcesFromArtifacts } from './review-sources';

// Re-exported so that this module's callers keep addressing day arithmetic and
// day addresses through the module they already import.
export { formatYmd, now, setTimezone, yesterday };
export { HIGHLIGHTS_PATH_PREFIX, localizeDate };

// The list segment on the end of a dated address. A list that is its
// edition's default carries none, so '' stands for every such list; the
// edition itself is told apart by the prefix at the front, not by this.
export const LIST_SEGMENTS: string[] = [
  ...new Set(publishedLists().map((list) => (list.slug === '' ? '' : `/${list.slug}`))),
];

// The sources page, once per published roster, built by the address module.
export const SOURCES_PATHS: string[] = publishedLists().map((list) => sourcesPath(list.id));

// Every reading of a day that is an address of its own: each list at each
// ranking. Both dimensions spell their default by absence, so the six readings
// start with the empty one — the French media at the ranking the API applies
// unasked — and no address writes out a default it already means.
export const DAY_VARIANTS: { list: (typeof PUBLISHER_LIST_IDS)[number]; ranking: RankingChoice['id'] }[] =
  PUBLISHER_LIST_IDS.flatMap((list) => RANKING_CHOICES.map((choice) => ({ list, ranking: choice.id }))).filter((variant) => isPublished(variant.list));

// The suffixes that tell one reading of a day from another *within* an
// edition. Editions are told apart by the prefix at the front, so mixing
// them here would list the same suffix twice and mean nothing.
export const daySegmentsFor = (locale: string): string[] =>
  DAY_VARIANTS.filter((variant) => localeForList(variant.list) === locale).map((variant) =>
    variantPath({ day: '1970-01-01', ...variant }),
  );

export const DAY_VARIANT_SEGMENTS: string[] = daySegmentsFor(DEFAULT_LOCALE);

export const SITEMAP_MIN_DATE = '04 Mar 2025 00:00:00 GMT';

// A list is only advertised from the first day it was collected for a whole
// day. Without this the newest edition's archive would reach back to the
// oldest one's start, offering addresses that can only answer an empty day.
export const firstDayOf = (list: (typeof PUBLISHER_LIST_IDS)[number]): string => {
  const entry = PUBLISHER_LISTS.find((candidate) => candidate.id === list);
  if (entry === undefined) return '0000-00-00';
  const [y, m, d] = entry.firstDay;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

// @nuxtjs/sitemap accepts priority only in tenths, so the type says tenths:
// a stray 0.75 is a silently dropped attribute, not a rounding.
export type SitemapPriority = 0 | 0.1 | 0.2 | 0.3 | 0.4 | 0.5 | 0.6 | 0.7 | 0.8 | 0.9 | 1;

export type SitemapUrl = {
  loc: string;
  lastmod?: string;
  changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority?: SitemapPriority;
};

export const days = (until: Date | undefined = undefined): string[] => {
  // Inclusive walk from SITEMAP_MIN_DATE up to and including upTo. The
  // legacy do-while overshot by one (pushed upTo+1 before checking),
  // which leaked today into the sitemap. Pre-check stops at upTo exactly.
  const upTo = until ?? yesterday();
  const out: Date[] = [];
  let cursor = setTimezone(new Date(Date.parse(SITEMAP_MIN_DATE)));
  while (cursor <= upTo) {
    out.push(cursor);
    cursor = setTimezone(
      new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1),
    );
  }

  return out.map((d) => `/${formatYmd(d)}`);
};

// Each edition names these pages itself, so the address follows the edition
// rather than being spelled here. Only the French edition is listed: the US
// one is excluded from the sitemap while it is dark (see nuxt.config.ts).
const PAGE_LASTMODS: [EditionPage, string][] = [
  ['legal', '2026-05-27'],
  ['terms', '2026-05-27'],
  ['contact', '2023-03-02'],
  ['support', '2023-03-07'],
  ['accessibility', '2026-12-18'],
  ['sitemap', '2026-12-19'],
];

// Every year-review address that is an address of its own: a year times a
// list. Derived from the registry rather than from a literal list of years, so
// adding a year to the registry advertises it here without a second edit.
// There is no ranking dimension: the review has one ranking.
export const YEAR_REVIEW_VARIANTS: YearReviewVariant[] = YEAR_REVIEWS.flatMap((entry) =>
  entry.lists.map((list) => ({ year: entry.year, list })),
);

// A year that has ended last changed at its close. One still collecting
// changed with its most recent day, which is the day the rest of the site
// reports as current — the two must not disagree.
const yearReviewLastmod = (year: number): string => {
  const current = now().getFullYear();
  if (year < current) return new Date(Date.UTC(year, 11, 31, 23)).toISOString();
  return yesterday().toISOString();
};

export const buildLegacySitemapUrls = (): SitemapUrl[] => {
  const yest = yesterday();
  const yestStr = formatYmd(yest);
  const yestIso = yest.toISOString();
  const sourcesLastmod = new Date('2025-03-08').toISOString();

  // The sources, once per list: they read no ranking.
  const perList: SitemapUrl[] = SOURCES_PATHS.map((loc) => ({ loc, lastmod: sourcesLastmod }));

  // Yesterday's top 10, once per list and ranking, as the archive days are —
  // but only for a list that had already started by then.
  const yesterdayPages: SitemapUrl[] = DAY_VARIANTS.filter(
    (variant) => yestStr >= firstDayOf(variant.list),
  ).map((variant) => ({
    loc: htmlPathFor({ day: yestStr, ...variant }),
    lastmod: yestIso,
  }));

  // The day's close, which is what the HTML and the Markdown both report as
  // their last modification: the two representations of one day must not claim
  // different dates.
  const closeOf = (d: string): string => {
    const day = new Date(d.replace('/', ''));
    day.setTime(day.getTime() + 23 * 60 * 60 * 1000);
    return day.toISOString();
  };

  const homes: SitemapUrl[] = [...new Set(publishedLists().map((list) => list.locale))].map(
    (locale) => ({ loc: editionHome(locale), lastmod: yestIso }),
  );

  // A month last changed when its last settled day closed.
  const archives: SitemapUrl[] = publishedLists().flatMap(({ id: list }) =>
    archiveMonths(list, yest).map((month) => ({
      loc: archivePath({ month, list }),
      lastmod: closeOf(`/${archiveDays({ month, list }, yest).at(-1)}`),
    })),
  );

  const fixed: SitemapUrl[] = [
    ...yesterdayPages,
    ...homes,
    ...archives,
    ...perList,
    ...PAGE_LASTMODS.map(([page, lastmod]) => ({
      loc: pathForPage(page, DEFAULT_LOCALE),
      lastmod: new Date(lastmod).toISOString(),
    })),
    // The newsletter pages (/lettre-quotidienne…) are reachable but stay out
    // of the sitemap until they are advertised (see nuxt.config.ts).
  ];

  const datedDays = days().filter((d) => d !== `/${yestStr}`);

  const dated = (variant: (typeof DAY_VARIANTS)[number]): SitemapUrl[] => {
    const from = firstDayOf(variant.list);
    return datedDays
      .filter((d) => d.replace('/', '') >= from)
      .map((d) => ({ loc: htmlPathFor({ day: d.replace('/', ''), ...variant }), lastmod: closeOf(d) }))
      .reverse();
  };

  // Newest first within a reading, the readings one after another, so a reader
  // of the file still walks each archive in the order it had on its own.
  const dynamic: SitemapUrl[] = DAY_VARIANTS.flatMap((variant) => dated(variant));

  // The year review. Unlike the dated pages, the HTML
  // is advertised for every list: there are six addresses in all, not
  // thousands, so there is no crawl budget to protect by hiding them, and each
  // is a genuinely different reading rather than a near-duplicate.
  const yearReviews: SitemapUrl[] = reviewSitemapAddresses(
    YEAR_REVIEW_VARIANTS,
    reviewSourcesFromArtifacts(),
    yearReviewLastmod,
  )
    // The sitemap module escapes what it is given.
    .map((address) => ({ loc: decodeURI(address.path), lastmod: address.lastmod }));

  return [...fixed, ...yearReviews, ...dynamic];
};

// One file per kind of page, so that a search console reports on each apart.
export const SITEMAP_SECTIONS = ['pages', 'days', 'first-measure', 'year-review'] as const;
export type SitemapSection = (typeof SITEMAP_SECTIONS)[number];

export const sectionOf = (loc: string): SitemapSection => {
  const day = parseDatedPath(loc);
  if (day !== undefined) return day.ranking === undefined ? 'days' : 'first-measure';
  return parseReviewPath(loc) === undefined ? 'pages' : 'year-review';
};

export const sitemapSections = (): Record<SitemapSection, SitemapUrl[]> => {
  const urls = buildLegacySitemapUrls();
  const of = (section: SitemapSection): SitemapUrl[] =>
    urls.filter(({ loc }) => sectionOf(loc) === section);

  return {
    pages: of('pages'),
    days: of('days'),
    'first-measure': of('first-measure'),
    'year-review': of('year-review'),
  };
};
