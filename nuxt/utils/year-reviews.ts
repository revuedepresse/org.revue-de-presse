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

export type YearReviewAvailability = { year: number; lists: PublisherListId[] };

// Every list is reviewable for every year collected: the lists all start on
// the same day (2025-03-04), so none of them has a year the others lack.
export const YEAR_REVIEWS: [YearReviewAvailability, ...YearReviewAvailability[]] = [
  { year: 2025, lists: [...PUBLISHER_LIST_IDS] },
  { year: 2026, lists: [...PUBLISHER_LIST_IDS] },
];

export const YEAR_REVIEW_YEARS: number[] = YEAR_REVIEWS.map((entry) => entry.year);

export const LATEST_YEAR_REVIEW: number = YEAR_REVIEW_YEARS.reduce(
  (latest, year) => (year > latest ? year : latest),
  YEAR_REVIEW_YEARS[0],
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
