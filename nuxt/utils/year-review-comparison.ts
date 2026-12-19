// Two years of the same list, read against each other.
//
// The honest comparison is the one both years can support. Collection began on
// 4 March 2025, so 2025 carries 303 days to 2026's 352, and a raw yearly total
// would report that difference as a change in the press. The window below is
// the part both years hold — and it holds exactly 290 collected days in each,
// with no gaps, so the comparison needs no weighting at all. That it is equal
// rather than merely overlapping is a fact about the collected data, checked
// against it, not an assumption.
//
// Pure, like the aggregate it reads.

import type { PublisherListId } from './publisher-lists';
import type { YearReviewAggregate } from './year-review';

export type OutletMovement = {
  handle: string;
  rankBefore?: number;
  rankAfter?: number;
  // rankBefore - rankAfter: positive means it climbed. Absent unless both
  // ranks exist, because a movement against a missing rank is not a number.
  movement?: number;
  status: 'held' | 'entered' | 'left';
};

export type SharedWindow = { from: string; to: string; days: number };

export type YearComparison = {
  list: PublisherListId;
  years: [number, number];
  sharedWindow: SharedWindow;
  // Engagement per appearance, which is coverage-independent by construction.
  perAppearance: { before: number; after: number; delta: number };
  concentration: { before: number; after: number; delta: number };
  movements: OutletMovement[];
};

// The first day collection ran for a whole day, and the last day both years
// have in common. Month-day only: the year is supplied by the caller.
export const SHARED_WINDOW_MONTH_DAY: { from: '03-04'; to: '12-18' } = {
  from: '03-04',
  to: '12-18',
};

const dayNumber = (day: string): number =>
  Date.UTC(
    Number(day.slice(0, 4)),
    Number(day.slice(5, 7)) - 1,
    Number(day.slice(8, 10)),
  ) / 86_400_000;

export const sharedWindowFor = (year: number): SharedWindow => {
  const from = `${year}-${SHARED_WINDOW_MONTH_DAY.from}`;
  const to = `${year}-${SHARED_WINDOW_MONTH_DAY.to}`;
  return { from, to, days: dayNumber(to) - dayNumber(from) + 1 };
};

const perAppearanceEngagement = (aggregate: YearReviewAggregate): number => {
  const { appearances } = aggregate.coverage;
  if (appearances === 0) return 0;
  const total = aggregate.standings.reduce((sum, outlet) => sum + outlet.engagement, 0);
  return total / appearances;
};

const ranksOf = (aggregate: YearReviewAggregate): Map<string, number> =>
  new Map(aggregate.standings.map((outlet, index) => [outlet.handle, index + 1]));

export const compareYears = (
  before: YearReviewAggregate,
  after: YearReviewAggregate,
): YearComparison => {
  const rankBefore = ranksOf(before);
  const rankAfter = ranksOf(after);

  const handles = [...new Set([...rankAfter.keys(), ...rankBefore.keys()])];

  const movements: OutletMovement[] = handles
    .map((handle): OutletMovement => {
      const was = rankBefore.get(handle);
      const now = rankAfter.get(handle);
      if (was !== undefined && now !== undefined) {
        return { handle, rankBefore: was, rankAfter: now, movement: was - now, status: 'held' };
      }
      if (now !== undefined) return { handle, rankAfter: now, status: 'entered' };
      return { handle, rankBefore: was, status: 'left' };
    })
    // Still-present outlets in this year's own order, then the ones that left,
    // which have no rank in this year to sort by.
    .sort((a, b) => {
      if (a.rankAfter === undefined && b.rankAfter === undefined) {
        return (a.rankBefore ?? 0) - (b.rankBefore ?? 0);
      }
      if (a.rankAfter === undefined) return 1;
      if (b.rankAfter === undefined) return -1;
      return a.rankAfter - b.rankAfter;
    });

  const beforePer = perAppearanceEngagement(before);
  const afterPer = perAppearanceEngagement(after);

  return {
    list: after.list,
    years: [before.year, after.year],
    sharedWindow: sharedWindowFor(after.year),
    perAppearance: { before: beforePer, after: afterPer, delta: afterPer - beforePer },
    concentration: {
      before: before.concentration.top3Share,
      after: after.concentration.top3Share,
      delta: after.concentration.top3Share - before.concentration.top3Share,
    },
    movements,
  };
};
