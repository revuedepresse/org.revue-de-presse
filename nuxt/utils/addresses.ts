export * from '@revue-de-presse/addresses/addresses';

import {
  MARKDOWN_SUFFIX,
  SITE_ORIGIN,
  type PublisherListId,
} from '@revue-de-presse/addresses/addresses';

// ---------------------------------------------------------------------------
// The year review: /revue-de-l-annee-2026
//
// A second variant family beside DayVariant, with one dimension fewer. A year
// is read three ways, not six: the review is computed on the end-of-day
// ranking alone, because the French media list has no first-sighting
// snapshots in either year, so a ranking switch here would offer a reading
// that does not exist. The address therefore never spells a ranking, and the
// middleware ignores ?classement= rather than answering 404 for it.
//
// Unaccented, like /accessibilite and /actualites-du-.

export type YearReviewVariant = { year: number; list: PublisherListId };

export const YEAR_REVIEW_PATH_PREFIX = '/revue-de-l-annee-';

export const yearReviewPath = (year: number): string =>
  `${YEAR_REVIEW_PATH_PREFIX}${year}`;

// Only the list, and only when it is not the default — the same rule the
// dated addresses follow, so the French media carry no parameter at all.
export const yearReviewVariantQuery = (variant: YearReviewVariant): string =>
  variant.list === 'fr' ? '' : `?liste=${variant.list}`;

export const yearReviewHtmlPathFor = (variant: YearReviewVariant): string =>
  `${yearReviewPath(variant.year)}${yearReviewVariantQuery(variant)}`;

export const yearReviewMarkdownPathFor = (variant: YearReviewVariant): string =>
  `${yearReviewPath(variant.year)}${MARKDOWN_SUFFIX}${yearReviewVariantQuery(variant)}`;

export const yearReviewHtmlUrlFor = (variant: YearReviewVariant): string =>
  `${SITE_ORIGIN}${yearReviewHtmlPathFor(variant)}`;

export const yearReviewMarkdownUrlFor = (variant: YearReviewVariant): string =>
  `${SITE_ORIGIN}${yearReviewMarkdownPathFor(variant)}`;

// Itself, like a dated page's canonical: the list is part of the identity,
// since a different list is a different top 10 and so a different page.
export const canonicalForYearReview = (variant: YearReviewVariant): string =>
  yearReviewHtmlUrlFor(variant);

// Reads a year-review path back. Undefined when the path is not one, so a
// caller can tell "not mine" from "mine but malformed" — the same contract
// parseDatedPath offers.
export const parseYearReviewPath = (
  path: string,
): { year: number; markdown: boolean } | undefined => {
  const m = /^\/revue-de-l-annee-(\d{4})(\.md)?$/.exec(path);
  if (!m) return undefined;
  return { year: Number(m[1]), markdown: m[2] !== undefined };
};
