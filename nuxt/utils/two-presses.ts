import { cleanQuote } from './quotes';
import type { SnapshotRecord } from './year-review';
import { dateOfYmd, isoWeekOf, isoWeekYearOf, mondayOf, ymdOf } from './weeks';

export type PressDay = { day: string; records: SnapshotRecord[] };

// Three is what fits a column without the reader scrolling past the comparison.
export const TOP_PER_PRESS = 3;

export type PressArticle = {
  handle: string;
  text: string;
  day: string;
  engagement: number;
};

export type PressSide = {
  articles: PressArticle[];
  // Everything the world published that week, not only the three shown.
  articles_count: number;
  engagement: number;
};

export type PressWeek = {
  // The ISO week year, which is not always the calendar year of the Monday.
  year: number;
  week: number;
  monday: string;
  sides: [PressSide, PressSide];
};

export type TwoPressesInput = {
  established: PressDay[];
  cooperative: PressDay[];
};

const engagementOf = (record: SnapshotRecord): number =>
  (record.likes ?? 0) + (record.reposts ?? 0);

// The three a column shows: the most relayed first, each a different article
// and, where the week allows it, a different outlet. An article collected on
// several days is one article; a single outlet holding all three slots would
// report its week rather than the week.
const pick = (articles: PressArticle[]): PressArticle[] => {
  const ranked = [...articles].sort(
    (a, b) => b.engagement - a.engagement || a.handle.localeCompare(b.handle),
  );

  const seen = new Set<string>();
  const unique = ranked.filter((article) => {
    const key = `${article.handle}|${article.text}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const outlets = new Set<string>();
  const spread = unique.filter((article) => {
    if (outlets.has(article.handle)) return false;
    outlets.add(article.handle);
    return true;
  });

  // Only when too few outlets published does a second article from one of
  // them take the empty slot.
  return [...spread, ...unique.filter((a) => !spread.includes(a))].slice(0, TOP_PER_PRESS);
};

const emptySide = (): { articles: PressArticle[]; count: number; engagement: number } => ({
  articles: [],
  count: 0,
  engagement: 0,
});

// Each press world ranked on its own, week by week, across every week the
// snapshots cover. No classification: who published, when, how much it was
// relayed, and the sentence itself — the four things the snapshots record.
export const twoPressesOf = (input: TwoPressesInput): PressWeek[] => {
  const weeks = new Map<
    string,
    { year: number; week: number; monday: string; sides: ReturnType<typeof emptySide>[] }
  >();

  ([input.established, input.cooperative] as const).forEach((days, side) => {
    for (const { day, records } of days) {
      const date = dateOfYmd(day);
      const weekYear = isoWeekYearOf(date);
      const week = isoWeekOf(date);
      const key = `${weekYear}-${String(week).padStart(2, '0')}`;

      const entry = weeks.get(key) ?? {
        year: weekYear,
        week,
        monday: ymdOf(mondayOf(date)),
        sides: [emptySide(), emptySide()],
      };
      const bucket = entry.sides[side];
      if (!bucket) continue;

      for (const record of records) {
        bucket.count += 1;
        bucket.engagement += engagementOf(record);
        const text = cleanQuote(record.text ?? '');
        if (text.length === 0) continue;
        bucket.articles.push({
          handle: record.screen_name,
          text,
          day,
          engagement: engagementOf(record),
        });
      }
      weeks.set(key, entry);
    }
  });

  return [...weeks.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, entry]) => ({
      year: entry.year,
      week: entry.week,
      monday: entry.monday,
      sides: entry.sides.map((side) => ({
        articles: pick(side.articles),
        articles_count: side.count,
        engagement: side.engagement,
      })) as [PressSide, PressSide],
    }));
};
