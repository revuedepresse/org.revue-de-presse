// What one (year, list) ships as: the aggregate, the comparison with the year
// before it when there is one, and the chart geometry.
//
// Pure — no filesystem. scripts/build-year-review.ts is the I/O around it, so
// everything here is exercised from fixtures rather than from a directory that
// only exists on a machine with the snapshots synced.

import type { PublisherListId } from './publisher-lists';
import { DEFAULT_RANKING, type Ranking } from './rankings';
import {
  aggregateYear,
  type SnapshotRecord,
  type YearReviewAggregate,
} from './year-review';
import { compareYears, withinSharedWindow, type YearComparison } from './year-review-comparison';
import {
  barChartGeometry,
  lineChartGeometry,
  type BarChartGeometry,
  type LineChartGeometry,
} from './year-review-geometry';

export type YearReviewBundle = {
  aggregate: YearReviewAggregate;
  comparison?: YearComparison;
  charts: {
    topOutlets: BarChartGeometry;
    monthly: LineChartGeometry;
    clock: BarChartGeometry;
  };
};

export type YearReviewIndex = {
  years: { year: number; lists: PublisherListId[] }[];
};

// How the collection names a day's file: one per (day, list, ranking).
//
// A page defaults to end-of-day, the only ranking the French media list is
// collected on and so the only basis on which all three lists can be compared
// with each other. The comparison grid asks for the other one by name.
export const snapshotFilename = (
  day: string,
  list: PublisherListId,
  ranking: Ranking = DEFAULT_RANKING,
): string => `${day}.${list}.${ranking}.json`;

// How many outlets the headline charts show. Twelve is about what fits a chart
// that must also survive a 320px viewport.
const TOP_OUTLETS = 12;

// A nominal drawing box. The SVG is rendered with a viewBox and width:100%, so
// these are proportions rather than pixels — the chart scales to its container
// and the 200% text-scaling and 320px reflow checks hold.
const BOX = { width: 100, height: 50 } as const;

export const buildBundle = (opts: {
  year: number;
  list: PublisherListId;
  days: { day: string; records: SnapshotRecord[] }[];
  // The previous year restricted to the shared window — not its whole year.
  // The generator holds each year's days and windows them on the way in.
  previousWindowed?: YearReviewAggregate;
}): YearReviewBundle => {
  const aggregate = aggregateYear({
    year: opts.year,
    list: opts.list,
    days: opts.days,
  });

  // The comparison is computed on the window both years hold, so this year is
  // aggregated a second time over that window alone. The page's standings and
  // coverage stay whole-year; only the year-against-year reading is windowed.
  const windowed = aggregateYear({
    year: opts.year,
    list: opts.list,
    days: withinSharedWindow(opts.days),
  });

  const top = aggregate.standings.slice(0, TOP_OUTLETS);

  // Every hour is a bar, present or not: a clock that omitted its empty hours
  // would read as a different shape rather than as a quiet hour, and the
  // array length would change with the data.
  const clockPoints = aggregate.clock.byHour.map((count, hour) => ({
    label: `${String(hour).padStart(2, '0')}h`,
    value: count,
  }));

  return {
    aggregate,
    ...(opts.previousWindowed
      ? { comparison: compareYears(opts.previousWindowed, windowed) }
      : {}),
    charts: {
      topOutlets: barChartGeometry({
        points: top.map((outlet) => ({ label: outlet.handle, value: outlet.appearances })),
        ...BOX,
      }),
      monthly: lineChartGeometry({
        series: top.map((outlet) => ({
          label: outlet.handle,
          values: aggregate.monthly.map((month) => month.byHandle[outlet.handle] ?? 0),
        })),
        ...BOX,
      }),
      clock: barChartGeometry({ points: clockPoints, ...BOX }),
    },
  };
};
