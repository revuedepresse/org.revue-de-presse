import { SITE_ORIGIN } from './addresses';
import { isHolder } from './holder-names';
import { openedInAddress, type Opened } from './opened-in-address';
import { grainOfKey, parseReviewPath, reviewAddressPath, type ReviewAddress } from './review-path';
import { periodFromQuery } from './timeline-address';
import { READINGS, type Reading } from './year-readings';
import { listOfReviewAt } from './year-review-read';

export { reviewAddressPath, type Period, type ReviewAddress } from './review-path';
export type { Opened } from './opened-in-address';

/** Where a view is found, and what a share of it names. */
export const urlForReviewAddress = (address: ReviewAddress): string =>
  `${SITE_ORIGIN}${reviewAddressPath(address)}`;

/**
 * The view a crawler should keep: the period, when one is named, and the
 * review itself otherwise. What the map or the table has open is drawn in the
 * browser, so the server sends the same document for each of them.
 */
export const indexedReviewAddress = ({ year, list, period }: ReviewAddress): ReviewAddress =>
  period === undefined ? { year, list } : { year, list, period };

export const canonicalForReviewAddress = (address: ReviewAddress): string =>
  urlForReviewAddress(indexedReviewAddress(address));

/** The part of the map that says what can be opened on it. */
export type HeldMap = {
  lists: readonly {
    map: {
      regions: readonly { label: string }[];
      outlets?: readonly { handle: string }[];
    };
  }[];
};

/** What a map holds, of the things an address can say are open. */
export const heldBy =
  (held: HeldMap | null | undefined) =>
  ({ kind, name }: Opened): boolean => {
    if (kind === 'detenteur') return isHolder(name);

    const map = held?.lists[0]?.map;
    if (map === undefined) return false;

    return kind === 'sujet'
      ? map.regions.some((region) => region.label === name)
      : (map.outlets?.some((outlet) => outlet.handle === name) ?? false);
  };

/** The query parameters that named a view before its path did. */
const RETIRED = ['onglet', 'par', 'semaine', 'sujet', 'presse', 'detenteur', 'liste', 'classement'];

/** What a query carries that is not the review's own. */
export const queryBesideReview = <V>(query: Record<string, V>): Record<string, V> =>
  Object.fromEntries(Object.entries(query).filter(([name]) => !RETIRED.includes(name)));

const readingOf = (said: unknown): Reading | undefined =>
  READINGS.find((reading) => reading === (Array.isArray(said) ? said[0] : said));

/** Whether a path names more than a review and its list. */
export const namesAView = ({ tab, grain, period, opened }: ReviewAddress): boolean =>
  [tab, grain, period, opened].some((part) => part !== undefined);

/**
 * The view of the review an address names, or undefined when it names none.
 *
 * The path answers alone once it names a view. A bare review is still read
 * with the query that used to name one: the host in front puts back the query
 * a redirect dropped, and a page kept offline is reached with it.
 */
export const reviewAddressAt = (
  path: string,
  query: Record<string, unknown> = {},
): ReviewAddress | undefined => {
  const read = parseReviewPath(path);
  if (read === undefined || namesAView(read)) return read;

  const address: ReviewAddress = { year: read.year, list: listOfReviewAt(path, query.liste) };
  const tab = readingOf(query.onglet);
  const key = periodFromQuery(query.semaine);
  const opened = openedInAddress(query);

  if (tab !== undefined) address.tab = tab;
  if (key !== undefined) address.period = { grain: grainOfKey(key), key };
  else if (query.par === 'mois' || query.par === 'month') address.grain = 'mois';
  if (opened !== undefined) address.opened = opened;

  return address;
};

/**
 * The view an address may call itself: what it opens is named only where the
 * map holds it, since an address is anyone's to write. However the map is
 * arranged, it is the same map.
 */
export const statedAddress = (
  { grain: _chosen, arrangement: _arranged, holding: _drawn, opened, ...address }: ReviewAddress,
  holds: (opened: Opened) => boolean,
): ReviewAddress => (opened !== undefined && holds(opened) ? { ...address, opened } : address);
