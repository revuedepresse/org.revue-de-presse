import { SITE_ORIGIN, yearReviewHtmlPathFor, type YearReviewVariant } from './addresses';
import { isHolder } from './holder-names';
import { openedInAddress } from './opened-in-address';
import { periodFromQuery } from './timeline-address';

/** The tab a review opens on, which therefore names itself in no address. */
export const DEFAULT_READING = 'chronologie';

export type Reading = 'chronologie' | 'carte' | 'sujets';

/** A period of the timeline: a week by its Monday, a month by its month. */
export type Period = { grain: 'semaine' | 'mois'; key: string };

/** What the map or the table has open: one subject, outlet or investor. */
export type Opened = { kind: 'sujet' | 'presse' | 'detenteur'; name: string };

export type ReviewAddress = YearReviewVariant & {
  tab?: Reading;
  period?: Period;
  opened?: Opened;
};

/**
 * The address of one view of the review, written as a reader would receive
 * it: the defaults the page already applies are left out, so the address of
 * the review itself stays the bare path it has always been.
 */
export const reviewAddressPath = (address: ReviewAddress): string => {
  const path = yearReviewHtmlPathFor({ year: address.year, list: address.list });
  const query = new URLSearchParams();

  if (address.tab !== undefined && address.tab !== DEFAULT_READING) {
    query.set('onglet', address.tab);
  }
  if (address.period !== undefined) {
    query.set('par', address.period.grain);
    query.set('semaine', address.period.key);
  }
  if (address.opened !== undefined) query.set(address.opened.kind, address.opened.name);

  const written = query.toString();
  return written === '' ? path : `${path}?${written}`;
};

/**
 * What the address says it is. Itself, always: a view the sitemap advertises
 * and that a reader can be sent has to answer for itself, and naming the bare
 * review instead asked a crawler to keep that one and drop this.
 */
export const canonicalForReviewAddress = (address: ReviewAddress): string =>
  `${SITE_ORIGIN}${reviewAddressPath(address)}`;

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

const READINGS: Reading[] = ['chronologie', 'carte', 'sujets'];

const readingOf = (said: unknown): Reading | undefined =>
  READINGS.find((reading) => reading === said);

const periodOf = (query: Record<string, unknown>): Period | undefined => {
  const key = periodFromQuery(query.semaine);
  if (key === undefined) return undefined;

  return { grain: query.par === 'mois' ? 'mois' : 'semaine', key };
};

/**
 * The view of the review an address names, read the way the page reads it,
 * so the head a reader is served and the address the sitemap advertises are
 * the same thing rather than two descriptions that drift apart. What it opens
 * is named only where the map holds it: an address is anyone's to write.
 */
export const reviewAddressFrom = (
  variant: YearReviewVariant,
  query: Record<string, unknown>,
  holds: (opened: Opened) => boolean,
): ReviewAddress => {
  const address: ReviewAddress = { year: variant.year, list: variant.list };
  const tab = readingOf(query.onglet);
  const period = periodOf(query);
  const opened = openedInAddress(query);

  if (tab !== undefined) address.tab = tab;
  if (period !== undefined) address.period = period;
  if (opened !== undefined && holds(opened)) address.opened = opened;

  return address;
};
