// A week of daily top-ten rankings, reduced to one ranking.
//
// The week is the unit because the lists post too rarely for a daily top ten
// to mean anything: on a 25-member list a day's ranking is mostly noise, and a
// week's is signal. Nothing upstream stores weeks — every snapshot is one day —
// so they are aggregated here, from the days the collection actually has.
//
// Pure: the generator reads the files and hands days in.

import { classifyPost } from './topics';
import { isoWeekIdOfYmd, isoWeekOf, mondayOf } from './weeks';
import { type SnapshotRecord, engagementOf } from './year-review';

export const WEEK_TOP_N = 10;

export type WeekEntry = {
  handle: string;
  rank: number;
  appearances: number;
  daysPresent: number;
  // The dates themselves, so a medium can be opened at the day it was in.
  days: string[];
  engagement: number;
};

// What a week was about, not only who was in it. Counted from the post text,
// which never leaves the generator: only the label and the counts travel.
export type WeekTopic = {
  topic: string;
  posts: number;
  // What the topic drew, which is how the 2025 review ranked a week's themes:
  // one widely relayed article says more about a week than five ignored ones.
  engagement: number;
  handles: string[];
};

// The week's most relayed article, quoted as the 2025 review quoted it.
export type WeekHeadline = {
  text: string;
  handle: string;
  day: string;
  engagement: number;
};

export type WeekAggregate = {
  weekId: string;
  year: number;
  week: number;
  monday: string;
  days: number;
  // The days themselves, so a week can be opened at the pages behind it.
  dayList: string[];
  appearances: number;
  // Everything the week was read from, not only the ranked ten.
  articles: number;
  engagement: number;
  entries: WeekEntry[];
  topics: WeekTopic[];
  headline?: WeekHeadline;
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
  byTopic: Map<string, { posts: number; engagement: number; handles: Set<string> }>;
  articles: number;
  engagement: number;
  headline?: WeekHeadline;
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
    const accumulator: Accumulator = accumulators.get(weekId) ?? {
      days: new Set<string>(),
      appearances: 0,
      byHandle: new Map(),
      byTopic: new Map(),
      articles: 0,
      engagement: 0,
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

      const engagement = engagementOf(record);
      accumulator.articles += 1;
      accumulator.engagement += engagement;

      const text = (record.text ?? '').trim();
      if (text.length > 0 && engagement > (accumulator.headline?.engagement ?? -1)) {
        accumulator.headline = {
          text,
          handle: record.screen_name,
          day,
          engagement,
        };
      }

      for (const topic of classifyPost(text)) {
        const counted = accumulator.byTopic.get(topic) ?? {
          posts: 0,
          engagement: 0,
          handles: new Set<string>(),
        };
        counted.posts += 1;
        counted.engagement += engagement;
        counted.handles.add(record.screen_name);
        accumulator.byTopic.set(topic, counted);
      }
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
      dayList: [...accumulator.days].sort(),
      appearances: accumulator.appearances,
      articles: accumulator.articles,
      engagement: accumulator.engagement,
      ...(accumulator.headline ? { headline: accumulator.headline } : {}),
      entries: [...accumulator.byHandle.entries()]
        .map(([handle, value]) => ({
          handle,
          rank: 0,
          appearances: value.appearances,
          daysPresent: value.days.size,
          days: [...value.days].sort(),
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
      topics: [...accumulator.byTopic.entries()]
        .map(([topic, counted]) => ({
          topic,
          posts: counted.posts,
          engagement: counted.engagement,
          handles: [...counted.handles].sort(),
        }))
        .sort((a, b) => b.engagement - a.engagement || a.topic.localeCompare(b.topic)),
    });
  }

  return weeks;
};
