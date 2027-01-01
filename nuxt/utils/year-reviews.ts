// Which years the review covers, and for which lists.
//
// Deliberately a constant rather than a runtime read of the generated
// index.json: this is what the app advertises, and advertising an address is a
// decision, not an observation. Adding 2027 is then one line here plus a
// generator run, and utils/year-reviews.spec.ts asserts the two agree — the
// one place a published address could otherwise outlive its file.
//
// It answers for years what publisher-lists.ts answers for days.

import { PUBLISHER_LIST_IDS, type PublisherListId } from './publisher-lists';
import { RANKINGS, type Ranking } from './rankings';
import { listsForLocale } from '@revue-de-presse/addresses';

export type YearReviewAvailability = {
  year: number;
  lists: PublisherListId[];
  /** The day its content last changed, which is what the sitemap reports. */
  changed: string;
};

// The French lists all start on the same day (2025-03-04), so none of them
// has a year the others lack, and each is reviewable for both years.
const FRENCH_LISTS = listsForLocale('fr-FR').map((list) => list.id);

// The US roster was collected from 2025-03-04 too, so its two years are the
// French ones: the same part-year in 2025 and the same whole one after. It is
// read in its own edition, where it is the only list, so its review names no
// list.
const US_LISTS = listsForLocale('en-US').map((list) => list.id);

export const YEAR_REVIEWS: [YearReviewAvailability, ...YearReviewAvailability[]] = [
  { year: 2025, lists: [...FRENCH_LISTS, ...US_LISTS], changed: '2026-12-31' },
  { year: 2026, lists: [...FRENCH_LISTS, ...US_LISTS], changed: '2026-12-31' },
];

export const YEAR_REVIEW_YEARS: number[] = YEAR_REVIEWS.map((entry) => entry.year);

export const LATEST_YEAR_REVIEW: number = YEAR_REVIEW_YEARS.reduce(
  (latest, year) => (year > latest ? year : latest),
  0,
);

export const isYearReviewAvailable = (year: number, list: PublisherListId): boolean =>
  YEAR_REVIEWS.some((entry) => entry.year === year && entry.lists.includes(list));

// A route parameter, narrowed to a year the review actually carries. Returns
// undefined for everything else, so the page renders the site's own
// not-found rather than an empty review of a year nobody collected.
export const yearReviewFromParam = (value: unknown): number | undefined => {
  if (typeof value !== 'string' || !/^\d{4}$/.test(value)) return undefined;
  const year = Number(value);
  return YEAR_REVIEW_YEARS.includes(year) ? year : undefined;
};

// Which rankings a list can be reviewed on.
//
// A second registry beside YEAR_REVIEWS, and a constant for the same reason:
// what the grid declares is a decision. The French media list carries the
// end-of-day ranking alone — collection never ran first-sighting for it — and
// that absence is published rather than hidden, so a reader of the grid can
// tell "no answer" from "no question".
const RANKINGS_BY_LIST: Record<PublisherListId, Ranking[]> = {
  'presse-francaise': ['end-of-day'],
  'medias-societaires-coop-medias': ['end-of-day', 'first-sighting'],
  'presse-francaise-et-medias-societaires-coop-medias': ['end-of-day', 'first-sighting'],
  us: [],
};

export const yearReviewRankingsFor = (list: PublisherListId): Ranking[] =>
  RANKINGS_BY_LIST[list] ?? [];

export const isYearReviewCellCollected = (
  list: PublisherListId,
  ranking: Ranking,
): boolean => yearReviewRankingsFor(list).includes(ranking);

export type YearReviewCell = {
  list: PublisherListId;
  ranking: Ranking;
  collected: boolean;
};

// Every (list, ranking) pair the grid lays out, in reading order and including
// the ones nothing was collected for. The cartesian product rather than the
// collected pairs: the grid's shape is the same every year, so a cell that
// gains collection fills in where it already sat.
// The French lists alone: the grid is the comparison the French review draws,
// and a US page showing French lists would read as the US list's own figures.
export const YEAR_REVIEW_CELLS: YearReviewCell[] = FRENCH_LISTS.flatMap((list) =>
  [...RANKINGS]
    .sort((a, b) => (a === b ? 0 : a === 'end-of-day' ? -1 : 1))
    .map((ranking) => ({ list, ranking, collected: isYearReviewCellCollected(list, ranking) })),
);
