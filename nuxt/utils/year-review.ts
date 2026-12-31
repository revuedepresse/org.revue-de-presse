// A year of daily top-10 rankings, reduced to what a year review can show.
//
// Pure: no filesystem, no clock, no network. The generator
// (scripts/build-year-review.ts) is the only I/O around it, which is what lets
// the whole of this file be exercised from fixtures.
//
// Two counts here are deliberately not the same number, and conflating them is
// the mistake this module exists to prevent: an outlet can hold more than one
// of a day's ten slots, so `appearances` (rows) and `daysPresent` (dates) come
// apart. Anything phrased as a share of the ranking divides by appearances.

import type { PublisherListId } from './publisher-lists';
import { DEFAULT_RANKING, type Ranking } from './rankings';

export type SnapshotRecord = {
  screen_name: string;
  reposts: number;
  likes: number;
  avatar_url?: string;
  // Present in the snapshots and deliberately never carried into an aggregate.
  text?: string;
  publication_id?: string;
  // Local timestamp, 'YYYY-MM-DDTHH:mm:ss'.
  date: string;
};

export type OutletStanding = {
  handle: string;
  avatarUrl?: string;
  appearances: number;
  daysPresent: number;
  shareOfAppearances: number;
  likes: number;
  reposts: number;
  engagement: number;
  meanEngagement: number;
  medianEngagement: number;
  longestStreak: number;
  firstDay: string;
  lastDay: string;
};

export type Distribution = {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
};

export type MonthlyAppearances = {
  month: string;
  byHandle: Record<string, number>;
};

export type YearReviewAggregate = {
  year: number;
  list: PublisherListId;
  ranking: Ranking;
  coverage: { collectedDays: number; appearances: number; daysShortOfTen: number };
  standings: OutletStanding[];
  monthly: MonthlyAppearances[];
  distribution: { likes: Distribution; reposts: Distribution; engagement: Distribution };
  concentration: { top3Share: number; top10Share: number };
  clock: { byHour: number[]; byWeekday: number[] };
};

// The 2025 edition's weighting, carried over so the two years are one series:
// a repost is a stronger signal than a like, because it republishes.
export const engagementOf = (record: SnapshotRecord): number =>
  (record.likes ?? 0) + (record.reposts ?? 0) * 2;

const TIMESTAMP_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/;

// Parsed from the string rather than through `new Date`, so a timestamp is read
// in the timezone it was written in. `new Date('…T17:23:12')` is local time,
// and on a build machine in another zone that silently moves an hour bucket.
const readTimestamp = (
  value: string,
): { year: number; month: number; day: number; hour: number } | undefined => {
  const m = TIMESTAMP_RE.exec(value ?? '');
  if (!m) return undefined;
  const [, y, mo, d, h] = m;
  const year = Number(y);
  const month = Number(mo);
  const day = Number(d);
  const hour = Number(h);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23) return undefined;
  return { year, month, day, hour };
};

// Days since epoch for a 'YYYY-MM-DD', via UTC so no timezone can shift it.
const dayNumber = (day: string): number | undefined => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return undefined;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000;
};

// Nearest-rank, which keeps every reported quantile a value that actually
// occurred rather than an interpolation between two that did not.
const quantile = (sorted: number[], p: number): number => {
  if (sorted.length === 0) return 0;
  const rank = Math.ceil(p * sorted.length);
  return sorted[Math.min(Math.max(rank, 1), sorted.length) - 1] ?? 0;
};

const distributionOf = (values: number[]): Distribution => {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    min: sorted[0] ?? 0,
    q1: quantile(sorted, 0.25),
    median: quantile(sorted, 0.5),
    q3: quantile(sorted, 0.75),
    max: sorted[sorted.length - 1] ?? 0,
  };
};

const longestRun = (dayNumbers: number[]): number => {
  if (dayNumbers.length === 0) return 0;
  const sorted = [...dayNumbers].sort((a, b) => a - b);
  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    const current = sorted[i] ?? 0;
    const previous = sorted[i - 1] ?? 0;
    run = current === previous + 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
};

type Accumulator = {
  appearances: number;
  days: Set<string>;
  likes: number;
  reposts: number;
  engagements: number[];
  avatarUrl?: string;
};

export const aggregateYear = (opts: {
  year: number;
  list: PublisherListId;
  // Which ranking the days were collected on. Carried through rather than
  // assumed, so a cell of the comparison grid can say which of the two
  // rankings it drew — the aggregates are otherwise shaped identically.
  ranking?: Ranking;
  days: { day: string; records: SnapshotRecord[] }[];
}): YearReviewAggregate => {
  const byHandle = new Map<string, Accumulator>();
  const monthly = new Map<string, Record<string, number>>();
  const byHour = new Array<number>(24).fill(0);
  const byWeekday = new Array<number>(7).fill(0);
  const likeValues: number[] = [];
  const repostValues: number[] = [];
  const engagementValues: number[] = [];

  let appearances = 0;
  let daysShortOfTen = 0;

  for (const { day, records } of opts.days) {
    if (records.length < 10) daysShortOfTen += 1;
    const month = day.slice(0, 7);
    if (!monthly.has(month)) monthly.set(month, {});
    const monthCounts = monthly.get(month)!;

    for (const record of records) {
      appearances += 1;
      const handle = record.screen_name;
      const engagement = engagementOf(record);

      let acc = byHandle.get(handle);
      if (!acc) {
        acc = { appearances: 0, days: new Set(), likes: 0, reposts: 0, engagements: [] };
        byHandle.set(handle, acc);
      }
      acc.appearances += 1;
      acc.days.add(day);
      acc.likes += record.likes ?? 0;
      acc.reposts += record.reposts ?? 0;
      acc.engagements.push(engagement);
      if (acc.avatarUrl === undefined && record.avatar_url) acc.avatarUrl = record.avatar_url;

      monthCounts[handle] = (monthCounts[handle] ?? 0) + 1;

      likeValues.push(record.likes ?? 0);
      repostValues.push(record.reposts ?? 0);
      engagementValues.push(engagement);

      // A record whose timestamp cannot be read is left out of the clock
      // rather than counted at midnight, which would invent a publishing peak
      // at the one hour nobody publishes in.
      const stamp = readTimestamp(record.date);
      if (stamp) {
        byHour[stamp.hour] = (byHour[stamp.hour] ?? 0) + 1;
        const weekday = new Date(
          Date.UTC(stamp.year, stamp.month - 1, stamp.day),
        ).getUTCDay();
        byWeekday[weekday] = (byWeekday[weekday] ?? 0) + 1;
      }
    }
  }

  const standings: OutletStanding[] = [...byHandle.entries()]
    .map(([handle, acc]) => {
      const days = [...acc.days].sort();
      const dayNumbers = days
        .map(dayNumber)
        .filter((n): n is number => n !== undefined);
      return {
        handle,
        ...(acc.avatarUrl ? { avatarUrl: acc.avatarUrl } : {}),
        appearances: acc.appearances,
        daysPresent: acc.days.size,
        shareOfAppearances: appearances > 0 ? acc.appearances / appearances : 0,
        likes: acc.likes,
        reposts: acc.reposts,
        engagement: acc.engagements.reduce((s, n) => s + n, 0),
        meanEngagement:
          acc.engagements.length > 0
            ? acc.engagements.reduce((s, n) => s + n, 0) / acc.engagements.length
            : 0,
        medianEngagement: quantile([...acc.engagements].sort((a, b) => a - b), 0.5),
        longestStreak: longestRun(dayNumbers),
        firstDay: days[0] ?? '',
        lastDay: days[days.length - 1] ?? '',
      };
    })
    // Total order: a tie broken by handle keeps the output stable across runs,
    // so a regenerated aggregate diffs only where the data moved.
    .sort(
      (a, b) =>
        b.appearances - a.appearances ||
        b.engagement - a.engagement ||
        a.handle.localeCompare(b.handle),
    );

  const shareOfTop = (n: number): number =>
    appearances > 0
      ? standings.slice(0, n).reduce((s, o) => s + o.appearances, 0) / appearances
      : 0;

  return {
    year: opts.year,
    list: opts.list,
    ranking: opts.ranking ?? DEFAULT_RANKING,
    coverage: { collectedDays: opts.days.length, appearances, daysShortOfTen },
    standings,
    monthly: [...monthly.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, counts]) => ({ month, byHandle: counts })),
    distribution: {
      likes: distributionOf(likeValues),
      reposts: distributionOf(repostValues),
      engagement: distributionOf(engagementValues),
    },
    concentration: { top3Share: shareOfTop(3), top10Share: shareOfTop(10) },
    clock: { byHour, byWeekday },
  };
};
