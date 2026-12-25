// A week of daily top-ten rankings, reduced to one ranking.
//
// The week is the unit because the lists post too rarely for a daily top ten
// to mean anything: on a 25-member list a day's ranking is mostly noise, and a
// week's is signal. Nothing upstream stores weeks — every snapshot is one day —
// so they are aggregated here, from the days the collection actually has.
//
// Pure: the generator reads the files and hands days in.

import { isoWeekIdOfYmd, isoWeekOf, mondayOf } from './weeks';
import { type SnapshotRecord, engagementOf } from './year-review';

export const WEEK_TOP_N = 10;

export type WeekEntry = {
  handle: string;
  rank: number;
  appearances: number;
  daysPresent: number;
  engagement: number;
};

export type WeekAggregate = {
  weekId: string;
  year: number;
  week: number;
  monday: string;
  days: number;
  appearances: number;
  entries: WeekEntry[];
};

const ymd = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;

const parse = (day: string): Date => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};

type Accumulator = {
  days: Set<string>;
  appearances: number;
  byHandle: Map<string, { appearances: number; days: Set<string>; engagement: number }>;
};

export const weekAggregatesOf = (
  days: { day: string; records: SnapshotRecord[] }[],
): Map<string, WeekAggregate> => {
  const accumulators = new Map<string, Accumulator>();

  for (const { day, records } of days) {
    // A day with no rows is a day the collection missed, not a week with a
    // hole in it: counting it would drag the week's day count up and every
    // per-day figure down.
    if (records.length === 0) continue;
    const weekId = isoWeekIdOfYmd(day);
    const accumulator = accumulators.get(weekId) ?? {
      days: new Set<string>(),
      appearances: 0,
      byHandle: new Map(),
    };
    accumulator.days.add(day);
    accumulator.appearances += records.length;
    for (const record of records) {
      const entry = accumulator.byHandle.get(record.screen_name) ?? {
        appearances: 0,
        days: new Set<string>(),
        engagement: 0,
      };
      entry.appearances += 1;
      entry.days.add(day);
      entry.engagement += engagementOf(record);
      accumulator.byHandle.set(record.screen_name, entry);
    }
    accumulators.set(weekId, accumulator);
  }

  const weeks = new Map<string, WeekAggregate>();
  for (const [weekId, accumulator] of accumulators) {
    const firstDay = [...accumulator.days].sort()[0] as string;
    const monday = mondayOf(parse(firstDay));
    const { year, week } = isoWeekOf(parse(firstDay));
    weeks.set(weekId, {
      weekId,
      year,
      week,
      monday: ymd(monday),
      days: accumulator.days.size,
      appearances: accumulator.appearances,
      entries: [...accumulator.byHandle.entries()]
        .map(([handle, value]) => ({
          handle,
          rank: 0,
          appearances: value.appearances,
          daysPresent: value.days.size,
          engagement: value.engagement,
        }))
        // The standings' own order, so a week and a year cannot disagree about
        // which of two media came first.
        .sort(
          (a, b) =>
            b.appearances - a.appearances ||
            b.engagement - a.engagement ||
            a.handle.localeCompare(b.handle),
        )
        .slice(0, WEEK_TOP_N)
        .map((entry, index) => ({ ...entry, rank: index + 1 })),
    });
  }

  return weeks;
};
