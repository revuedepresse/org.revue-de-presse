// What one (year, list) ships as: the aggregate, the comparison with the year
// before it when there is one, and the chart geometry.
//
// Pure — no filesystem. scripts/build-year-review.ts is the I/O around it, so
// everything here is exercised from fixtures rather than from a directory that
// only exists on a machine with the snapshots synced.

import type { YearReviewLeads } from './year-review-leads';
import { apiIdOf, type PublisherListId } from './publisher-lists';
import { DEFAULT_RANKING, type Ranking } from './rankings';
import {
  aggregateYear,
  type SnapshotRecord,
  type YearReviewAggregate,
} from './year-review';
import { compareYears, withinSharedWindow, type YearComparison } from './year-review-comparison';
import type { BarChartGeometry, ChartGeometry } from './ports/geometry';

export type YearReviewBundle = {
  aggregate: YearReviewAggregate;
  comparison?: YearComparison;
  charts: {
    // One sparkline per outlet, in standings order, so a row and its line are
    // matched by position. There is no top-outlets chart any more: a ranked
    // bar per named row is a meter list, which is HTML and needs no geometry.
    trends: { handle: string; path: string }[];
    // The busiest outlet-month, which every sparkline is scaled against and
    // the page states, since a shape means nothing without it.
    trendMax: number;
    clock: BarChartGeometry;
  };
  // The publication each advertised address is named after. Absent on a
  // bundle built before the leads were gathered, so a page asks and copes.
  leads?: YearReviewLeads;
};

export type YearReviewIndex = {
  // As the files are named: the API's word for each list, not the site's.
  years: { year: number; lists: string[] }[];
};

// How the collection names a day's file: one per (day, list, ranking).
//
// A page defaults to end-of-day, the only ranking the French media list is
// collected on and so the only basis on which all three lists can be compared
// with each other. The comparison grid asks for the other one by name.
// The collection wrote these files under the API's name for the list, which
// is not the one the site now spells in its addresses.
export const snapshotFilename = (
  day: string,
  list: PublisherListId,
  ranking: Ranking = DEFAULT_RANKING,
): string => `${day}.${apiIdOf(list)}.${ranking}.json`;

// How many outlets the meter list ranks before the full table takes over.
// Twelve reaches past the flat head of the distribution — the first five
// outlets are within eleven appearances of each other — and into the fall.
export const TOP_OUTLETS = 12;

// A sparkline's nominal box: wide and short, as a table cell wants it.
export const SPARK_BOX = { width: 60, height: 12 } as const;

// A nominal drawing box. The SVG is rendered with a viewBox and width:100%, so
// these are proportions rather than pixels — the chart scales to its container
// and the 200% text-scaling and 320px reflow checks hold.
const BOX = { width: 100, height: 50 } as const;

export const buildBundle = (opts: {
  year: number;
  list: PublisherListId;
  geometry: ChartGeometry;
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


  // One line per outlet, all scaled against the busiest outlet-month, so a
  // tall sparkline means the same thing in every row of the table.
  const monthsByHandle = (handle: string): number[] =>
    aggregate.monthly.map((month) => month.byHandle[handle] ?? 0);

  const trendMax = aggregate.monthly.reduce(
    (max, month) =>
      Object.values(month.byHandle).reduce((m, n) => (n > m ? n : m), max),
    0,
  );

  const trends = aggregate.standings.map((outlet) => ({
    handle: outlet.handle,
    path: opts.geometry.sparklineGeometry({
      values: monthsByHandle(outlet.handle),
      max: trendMax,
      ...SPARK_BOX,
    }).path,
  }));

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
      trends,
      trendMax,
      clock: opts.geometry.barChartGeometry({ points: clockPoints, ...BOX }),
    },
  };
};
