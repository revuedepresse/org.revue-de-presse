// The week review artifact: for every list, 53 weeks, each holding both years.
//
// Weeks are paired by ISO week number, so week 25 of one year sits beside week
// 25 of the other and moving along the scrubber compares like with like.
//
// A week either year lacks is carried as an empty slot rather than dropped.
// Collection began in March 2025, so the first nine weeks of that year have no
// data at all — and a week view that hid them would be claiming the two years
// start together. The gap is information.

import { PUBLISHER_LIST_IDS, type PublisherListId } from './publisher-lists';
import { type WeekAggregate, weekAggregatesOf } from './week-review';
import type { SnapshotRecord } from './year-review';

// An ISO year has 52 weeks, or 53 when it starts on a Thursday (or a Wednesday
// in a leap year). The artifact always carries 53 so the scrubber's length is
// a constant and week 53 is simply empty in most years.
export const WEEKS_IN_YEAR = 53;

export type WeekPair = {
  week: number;
  collected: boolean;
  years: [WeekAggregate | undefined, WeekAggregate | undefined];
  // Media ranked in this week in both years, and those in one year only.
  held: string[];
  only: [string[], string[]];
};

export type WeekReviewList = {
  list: PublisherListId;
  collected: boolean;
  weeks: WeekPair[];
};

export type WeekReview = {
  years: [number, number];
  lists: WeekReviewList[];
};

export type WeekReviewDays = { day: string; records: SnapshotRecord[] }[];

export type WeekReviewInput = {
  years: [number, number];
  days: Record<PublisherListId, Record<number, WeekReviewDays>>;
};

const handlesOf = (week: WeekAggregate | undefined): Set<string> =>
  new Set((week?.entries ?? []).map((entry) => entry.handle));

export const buildWeekReview = (input: WeekReviewInput): WeekReview => ({
  years: input.years,
  lists: PUBLISHER_LIST_IDS.map((list) => {
    const [earlier, later] = input.years;
    const byYear = [earlier, later].map((year) =>
      weekAggregatesOf(input.days[list]?.[year] ?? []),
    );

    // Keyed by week number, not by week id: the point is to put the same week
    // of two different years side by side.
    const indexed = byYear.map((weeks) => {
      const byNumber = new Map<number, WeekAggregate>();
      for (const week of weeks.values()) byNumber.set(week.week, week);
      return byNumber;
    });

    const weeks: WeekPair[] = Array.from({ length: WEEKS_IN_YEAR }, (_, index) => {
      const week = index + 1;
      const years: [WeekAggregate | undefined, WeekAggregate | undefined] = [
        indexed[0]?.get(week),
        indexed[1]?.get(week),
      ];
      const [before, after] = years.map(handlesOf) as [Set<string>, Set<string>];
      return {
        week,
        collected: years.some((year) => year !== undefined),
        years,
        held: [...before].filter((handle) => after.has(handle)).sort(),
        only: [
          [...before].filter((handle) => !after.has(handle)).sort(),
          [...after].filter((handle) => !before.has(handle)).sort(),
        ],
      };
    });

    return {
      list,
      collected: weeks.some((week) => week.collected),
      weeks,
    };
  }),
});
