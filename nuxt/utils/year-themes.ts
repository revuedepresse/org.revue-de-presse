import type { SnapshotRecord } from './year-review';
import { cleanQuote } from './quotes';
import { classifyPost } from './topics';
import { withinSharedWindow } from './year-review-comparison';

export type ThemeDay = { day: string; records: SnapshotRecord[] };

export type ThemeHeadline = {
  text: string;
  handle: string;
  day: string;
  engagement: number;
};

export type ThemeYear = {
  year: number;
  engagement: number;
  articles: number;
  headline?: ThemeHeadline;
};

export type YearTheme = {
  topic: string;
  years: [ThemeYear, ThemeYear];
};

const engagementOf = (record: SnapshotRecord): number =>
  (record.likes ?? 0) + (record.reposts ?? 0);

// A theme's year, summed over every article classified into it.
//
// Restricted to the window both years share: collection began in March 2025,
// so counting January and February 2026 would hand the later year two months
// the earlier one has no way to answer.
export const themesOf = (days: ThemeDay[], years: [number, number]): YearTheme[] => {
  const totals = new Map<string, [ThemeYear, ThemeYear]>();

  for (const { day, records } of withinSharedWindow(days)) {
    const side = years.indexOf(Number(day.slice(0, 4)));
    if (side !== 0 && side !== 1) continue;

    for (const record of records) {
      // Stored one decode step short of prose: wrapped in quotation marks, its
      // own quotes escaped, its line breaks written as the characters \ and n.
      const text = cleanQuote(record.text ?? '');
      const engagement = engagementOf(record);

      for (const topic of classifyPost(text)) {
        const entry = totals.get(topic) ?? [
          { year: years[0], engagement: 0, articles: 0 },
          { year: years[1], engagement: 0, articles: 0 },
        ];
        const year = entry[side];
        year.engagement += engagement;
        year.articles += 1;
        if (text.length > 0 && engagement > (year.headline?.engagement ?? -1)) {
          year.headline = { text, handle: record.screen_name, day, engagement };
        }
        totals.set(topic, entry);
      }
    }
  }

  return [...totals.entries()]
    .map(([topic, years_]) => ({ topic, years: years_ }))
    .sort(
      (a, b) =>
        b.years[0].engagement +
        b.years[1].engagement -
        (a.years[0].engagement + a.years[1].engagement) || a.topic.localeCompare(b.topic),
    );
};
