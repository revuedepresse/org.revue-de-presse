// Two years of the same list, read against each other.
//
// The honest comparison is the one both years can support. Collection began on
// 4 March 2025, so 2025 carries 303 days to 2026's 352, and a raw yearly total
// would report that difference as a change in the press. The window below is
// the part both years hold.
//
// compareYears takes aggregates that have ALREADY been restricted to that
// window: withinSharedWindow does the restricting, and the caller applies it to
// both years. It used to take whole-year aggregates while the page told the
// reader the window had been applied — so the 2026 ranking, January and
// February included, was being read against a 2025 ranking that began in March.
//
// The day counts are read back out of the windowed aggregates, per year, so
// the page states what was actually compared. A calendar span cannot tell us
// that: 4 March to 18 December is 290 days in every year, leap or not, and a
// year missing collection days inside the window would still have been
// reported as 290.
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

export type SharedWindow = {
  from: string;
  to: string;
  // Counted from each windowed aggregate, not from the calendar.
  daysBefore: number;
  daysAfter: number;
  // Equal lengths mean the totals can be read against each other directly.
  // Unequal lengths do not invalidate the per-appearance rates, which are
  // coverage-independent, but the page must say which it is.
  equalLength: boolean;
};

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

// The window's calendar bounds for a year. Bounds only: it makes no claim
// about how many days were collected inside them.
export const sharedWindowFor = (year: number): { from: string; to: string } => ({
  from: `${year}-${SHARED_WINDOW_MONTH_DAY.from}`,
  to: `${year}-${SHARED_WINDOW_MONTH_DAY.to}`,
});

// Restricts a year's days to the window both years hold. Compared by month-day
// so one function serves every year.
export const withinSharedWindow = <T extends { day: string }>(days: T[]): T[] =>
  days.filter((entry) => {
    const monthDay = entry.day.slice(5, 10);
    return monthDay >= SHARED_WINDOW_MONTH_DAY.from && monthDay <= SHARED_WINDOW_MONTH_DAY.to;
  });

const perAppearanceEngagement = (aggregate: YearReviewAggregate): number => {
  const { appearances } = aggregate.coverage;
  if (appearances === 0) return 0;
  const total = aggregate.standings.reduce((sum, outlet) => sum + outlet.engagement, 0);
  return total / appearances;
};

const ranksOf = (aggregate: YearReviewAggregate): Map<string, number> =>
  new Map(aggregate.standings.map((outlet, index) => [outlet.handle, index + 1]));

// Both aggregates must already be restricted to the shared window; see
// withinSharedWindow. Passing whole years here is the defect this signature
// exists to make visible.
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
    sharedWindow: {
      ...sharedWindowFor(after.year),
      daysBefore: before.coverage.collectedDays,
      daysAfter: after.coverage.collectedDays,
      equalLength: before.coverage.collectedDays === after.coverage.collectedDays,
    },
    perAppearance: { before: beforePer, after: afterPer, delta: afterPer - beforePer },
    concentration: {
      before: before.concentration.top3Share,
      after: after.concentration.top3Share,
      delta: after.concentration.top3Share - before.concentration.top3Share,
    },
    movements,
  };
};
