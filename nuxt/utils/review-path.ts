// The address of one view of the review, written and read as a path:
//
//   /en-US/year-in-review-2026[/{list}][/{tab}][/{grain}/{period}][/{kind}/{name}]
//
// The map's tab may be followed by how it is drawn: [/{arrangement}][/{holding}]
//
// Each edition spells the segments in its own words.

import {
  defaultListForLocale,
  listFromSlug,
  localeForList,
  segmentsFor,
  type Locale,
} from '@revue-de-presse/addresses';
import type { Arrangement, Holding } from '@design-system/utils/topic-map-arrangements';
import { splitEdition, yearReviewHtmlPathFor, type YearReviewVariant } from './addresses';
import { KINDS, type Opened } from './opened-in-address';
import { periodFromQuery } from './timeline-address';
import { READINGS, type Reading } from './year-readings';

export type Grain = 'semaine' | 'mois';

/** A period of the timeline: a week by its Monday, a month by its month. */
export type Period = { grain: Grain; key: string };

export type ReviewAddress = YearReviewVariant & {
  tab?: Reading;
  /** The grouping chosen when no period of it is named yet. */
  grain?: Grain;
  period?: Period;
  /** How the map is arranged, by proximity when not said. */
  arrangement?: Arrangement;
  /** Whether the map draws who holds the titles; it does when not said. */
  holding?: Holding;
  /** What the map or the table has open: one subject, outlet or investor. */
  opened?: Opened;
};

type Words = {
  tabs: Record<Reading, string>;
  grains: Record<Grain, string>;
  kinds: Record<Opened['kind'], string>;
  /** Only what differs from the map as it opens, and only what this edition's
   *  map offers: no US outlet has a recorded holder. */
  arrangements: Partial<Record<Arrangement, string>>;
  holdings: Partial<Record<Holding, string>>;
};

export const REVIEW_WORDS: Record<Locale, Words> = {
  'fr-FR': {
    tabs: { chronologie: 'chronologie', carte: 'carte', sujets: 'sujets' },
    grains: { semaine: 'semaine', mois: 'mois' },
    kinds: { sujet: 'mot-clef', presse: 'media', detenteur: 'actionnaire' },
    arrangements: { families: 'par-famille', volume: 'par-volume', holders: 'par-actionnaire' },
    holdings: { hidden: 'sans-actionnaires' },
  },
  'en-US': {
    tabs: { chronologie: 'timeline', carte: 'map', sujets: 'topics' },
    grains: { semaine: 'week', mois: 'month' },
    kinds: { sujet: 'keyword', presse: 'outlet', detenteur: 'shareholder' },
    arrangements: { families: 'by-family', volume: 'by-volume' },
    holdings: {},
  },
};

const GRAINS: readonly Grain[] = ['semaine', 'mois'];
const ARRANGED: readonly Arrangement[] = ['families', 'volume', 'holders'];
const HOLDINGS: readonly Holding[] = ['hidden'];

const named = <K extends string>(
  keys: readonly K[],
  words: Partial<Record<K, string>>,
  segment: string | undefined,
): K | undefined =>
  segment === undefined ? undefined : keys.find((key) => words[key] === segment);

export const grainOfKey = (key: string): Grain => (key.length === 7 ? 'mois' : 'semaine');

/** The bare review when nothing beyond its opening tab is named. */
export const reviewAddressPath = (address: ReviewAddress): string => {
  const words = REVIEW_WORDS[localeForList(address.list)];
  const tab = address.tab ?? READINGS[0];
  const after: string[] = [];

  if (tab === 'carte') {
    const drawn = [
      address.arrangement && words.arrangements[address.arrangement],
      address.holding && words.holdings[address.holding],
    ];
    after.push(...drawn.filter((word) => word !== undefined));
  }
  if (address.period !== undefined) {
    after.push(words.grains[address.period.grain], address.period.key);
  } else if (address.grain === 'mois') {
    after.push(words.grains.mois);
  }
  if (address.opened !== undefined) {
    after.push(words.kinds[address.opened.kind], encodeURIComponent(address.opened.name));
  }

  const segments = tab === READINGS[0] && after.length === 0 ? [] : [words.tabs[tab], ...after];

  return [yearReviewHtmlPathFor({ year: address.year, list: address.list }), ...segments].join('/');
};

const decoded = (segment: string): string | undefined => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return undefined;
  }
};

/**
 * Reads such a path back. Undefined for anything else, a segment left over or
 * out of place included.
 */
export const parseReviewPath = (path: string): ReviewAddress | undefined => {
  const { locale, rest } = splitEdition(path);
  const [, head = '', ...given] = rest.split('/');
  const review = segmentsFor(locale).review;
  if (!head.startsWith(review) || !/^\d{4}$/.test(head.slice(review.length))) return undefined;

  const segments = given.map(decoded);
  if (segments.some((segment) => segment === undefined || segment === '')) return undefined;

  const words = REVIEW_WORDS[locale];
  const address: ReviewAddress = {
    year: Number(head.slice(review.length)),
    list: defaultListForLocale(locale),
  };

  const list = segments[0] === undefined ? undefined : listFromSlug(segments[0]);
  if (list !== undefined) {
    if (localeForList(list) !== locale) return undefined;
    address.list = list;
    segments.shift();
  }

  const tab = named(READINGS, words.tabs, segments[0]);
  if (tab === undefined) return segments.length === 0 ? address : undefined;
  address.tab = tab;
  segments.shift();

  if (tab === 'carte') {
    const arrangement = named(ARRANGED, words.arrangements, segments[0]);
    if (arrangement !== undefined) {
      address.arrangement = arrangement;
      segments.shift();
    }
    const holding = named(HOLDINGS, words.holdings, segments[0]);
    if (holding !== undefined) {
      address.holding = holding;
      segments.shift();
    }
  }

  const grain = named(GRAINS, words.grains, segments[0]);
  if (grain !== undefined) {
    segments.shift();
    const key = periodFromQuery(segments[0]);
    if (key !== undefined) {
      if (grainOfKey(key) !== grain) return undefined;
      address.period = { grain, key };
      segments.shift();
    } else if (grain === 'mois') {
      address.grain = grain;
    } else {
      return undefined;
    }
  }

  const kind = named(KINDS, words.kinds, segments[0]);
  if (kind !== undefined) {
    const name = segments[1];
    if (name === undefined) return undefined;
    address.opened = { kind, name };
    segments.splice(0, 2);
  }

  return segments.length === 0 ? address : undefined;
};
