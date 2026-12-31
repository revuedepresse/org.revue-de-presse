export * from '@revue-de-presse/addresses/addresses';

import {
  MARKDOWN_SUFFIX,
  SITE_ORIGIN,
  editionPrefix,
  splitEdition,
} from '@revue-de-presse/addresses/addresses';
import { listFromSlug, slugForList, type PublisherListId } from '@revue-de-presse/addresses/publisher-lists';
import {
  DEFAULT_LOCALE,
  defaultListForLocale,
  localeForList,
  segmentsFor,
} from '@revue-de-presse/addresses/editions';

// ---------------------------------------------------------------------------
// The year review: /fr-FR/revue-de-l-annee-2026
//
// A second variant family beside DayVariant, with one dimension fewer. A year
// is read three ways, not six: the review is computed on the end-of-day
// ranking alone, because the French media list has no first-sighting
// snapshots in either year, so a ranking switch here would offer a reading
// that does not exist. The address therefore never spells a ranking, and the
// middleware ignores ?classement= rather than answering 404 for it.
//
// It is spelled the way every other address here is: the edition first, then
// the page, then the list as a segment when it is not the edition's default.
// Unaccented, like /accessibilite and /actualites-du-.

export type YearReviewVariant = { year: number; list: PublisherListId };

// Each edition writes the year after its own word for the review, as it does
// for a dated page.
export const yearReviewSegment = (list: PublisherListId): string =>
  segmentsFor(localeForList(list)).review;

export const YEAR_REVIEW_SEGMENT = segmentsFor(DEFAULT_LOCALE).review;

export const yearReviewPath = (
  year: number,
  list: PublisherListId = 'presse-francaise',
): string => `${editionPrefix(list)}/${yearReviewSegment(list)}${year}`;

// Only the list, and only when it is not the edition's default — the same
// rule the dated addresses follow, so the French media carry no segment.
export const yearReviewVariantPath = (variant: YearReviewVariant): string => {
  const slug = slugForList(variant.list);
  return slug === '' ? '' : `/${slug}`;
};

export const yearReviewHtmlPathFor = (variant: YearReviewVariant): string =>
  `${yearReviewPath(variant.year, variant.list)}${yearReviewVariantPath(variant)}`;

export const yearReviewMarkdownPathFor = (variant: YearReviewVariant): string =>
  `${yearReviewHtmlPathFor(variant)}${MARKDOWN_SUFFIX}`;

export const yearReviewHtmlUrlFor = (variant: YearReviewVariant): string =>
  `${SITE_ORIGIN}${yearReviewHtmlPathFor(variant)}`;

export const yearReviewMarkdownUrlFor = (variant: YearReviewVariant): string =>
  `${SITE_ORIGIN}${yearReviewMarkdownPathFor(variant)}`;

// Itself, like a dated page's canonical: the list is part of the identity,
// since a different list is a different top 10 and so a different page.
export const canonicalForYearReview = (variant: YearReviewVariant): string =>
  yearReviewHtmlUrlFor(variant);

// Reads a year-review path back, edition prefix and list segment included.
// Undefined when the path is not one, so a caller can tell "not mine" from
// "mine but malformed" — the same contract parseDatedPath offers.
export const parseYearReviewPath = (
  path: string,
): { year: number; list: PublisherListId; markdown: boolean } | undefined => {
  const { locale, rest } = splitEdition(path);
  // Its own edition's word for it: the French review is no address of the US
  // edition, and the other way round.
  const word = segmentsFor(locale).review.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(`^/${word}(\\d{4})(?:/([^/.]+))?(\\.md)?$`).exec(rest);
  if (!m) return undefined;

  const slug = m[2];
  const list = slug === undefined ? defaultListForLocale(locale) : listFromSlug(slug);
  if (list === undefined) return undefined;
  if (localeForList(list) !== locale) return undefined;

  return { year: Number(m[1]), list, markdown: m[3] !== undefined };
};
