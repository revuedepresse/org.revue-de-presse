import { usEditionEnabled } from '@revue-de-presse/addresses';
import type { PublisherListId } from '../utils/publisher-lists';
import { indexedReviewAddress, reviewAddressPath, type ReviewAddress } from '../utils/review-addresses';

export type SubjectSource = { label: string; from: string; to: string };
export type OutletSource = { handle: string; years: number[] };

/** A period and the year that reads it, which is not always the year it starts in. */
export type PeriodSource = { key: string; year: number };

export type ReviewSources = {
  periods: Partial<Record<string, { weeks: PeriodSource[]; months: PeriodSource[] }>>;
  maps: Partial<
    Record<string, { subjects: SubjectSource[]; outlets: OutletSource[]; holders: string[] }>
  >;
};

export type AdvertisedAddress = { path: string; lastmod: string };
export type ViewAddress = AdvertisedAddress & { view: ReviewAddress };

const spans = (subject: SubjectSource, year: number): boolean =>
  Number(subject.from.slice(0, 4)) <= year && year <= Number(subject.to.slice(0, 4));

const inYear = (periods: PeriodSource[], year: number): string[] =>
  periods.filter((period) => period.year === year).map((period) => period.key);

/**
 * Every view of one year of one list that a reader can be sent.
 *
 * The periods come from the timeline the year actually has rather than from
 * the calendar: the record opens in March 2025, so a year is not twelve
 * months, and listing the twelve would name nine empty views. The same rule
 * governs the rest — an outlet is listed for a year
 * it carried something, a keyword for a year it spans, an investor only for
 * the list whose holdings are recorded.
 */
const viewsOf = (year: number, list: string): ((sources: ReviewSources) => ReviewAddress[]) => {
  return (sources) => {
    const at = { year, list: list as PublisherListId };
    const periods = sources.periods[list];
    const map = sources.maps[list];
    const views: ReviewAddress[] = [at];

    for (const key of inYear(periods?.weeks ?? [], year)) {
      views.push({ ...at, period: { grain: 'semaine', key } });
    }
    for (const key of inYear(periods?.months ?? [], year)) {
      views.push({ ...at, period: { grain: 'mois', key } });
    }

    for (const subject of map?.subjects ?? []) {
      if (!spans(subject, year)) continue;
      views.push({ ...at, tab: 'carte', opened: { kind: 'sujet', name: subject.label } });
      views.push({ ...at, tab: 'sujets', opened: { kind: 'sujet', name: subject.label } });
    }

    for (const outlet of map?.outlets ?? []) {
      if (!outlet.years.includes(year)) continue;
      views.push({ ...at, tab: 'carte', opened: { kind: 'presse', name: outlet.handle } });
    }

    for (const holder of map?.holders ?? []) {
      views.push({ ...at, tab: 'carte', opened: { kind: 'detenteur', name: holder } });
    }

    return views;
  };
};

/**
 * When a year last changed, asked of the caller rather than decided here: the
 * dated pages and the review must not report different dates for one year, so
 * there is one rule for it and this is not a second.
 */
export type LastmodOf = (year: number) => string;

const atYearEnd = (year: number): string => new Date(Date.UTC(year, 11, 31, 23)).toISOString();

/**
 * `enabled` is the edition flag, and it governs the views for the same reason
 * it governs the prefix: both are written from it, the sitemap at build time
 * and the canonical at request time. Advertising a view while the prefix is
 * withheld publishes an address whose page names a different one.
 */
export const reviewViewAddresses = (
  variants: { year: number; list: string }[],
  sources: ReviewSources,
  lastmodOf: LastmodOf = atYearEnd,
  enabled: boolean = usEditionEnabled(),
): ViewAddress[] => {
  const seen = new Set<string>();
  const advertised: ViewAddress[] = [];

  for (const variant of variants) {
    const lastmod = lastmodOf(variant.year);

    const views = enabled
      ? viewsOf(variant.year, variant.list)(sources)
      : [{ year: variant.year, list: variant.list as PublisherListId }];

    for (const view of views) {
      const path = reviewAddressPath(view);
      if (seen.has(path)) continue;
      seen.add(path);
      advertised.push({ path, lastmod, view });
    }
  }

  return advertised;
};

/** The views whose canonical is themselves, which are the ones to index. */
export const reviewSitemapAddresses = (
  ...given: Parameters<typeof reviewViewAddresses>
): AdvertisedAddress[] =>
  reviewViewAddresses(...given)
    .filter(({ path, view }) => reviewAddressPath(indexedReviewAddress(view)) === path)
    .map(({ path, lastmod }) => ({ path, lastmod }));
