import type { PostMedia } from './post-media';
import { plainText } from './quotes';
import type { SnapshotRecord } from './year-review';
import { dateOfYmd, isoWeekOf, isoWeekYearOf, mondayOf, ymdOf } from './weeks';

export type PressDay = { day: string; records: SnapshotRecord[] };

// Three is what fits a column without the reader scrolling past the comparison.
export const TOP_PER_PRESS = 3;

export type PressArticle = {
  handle: string;
  uri?: string;
  text: string;
  day: string;
  engagement: number;
  // Who filed it, as the reader knows them: a handle under a quote names an
  // outlet, a face recognises one.
  avatar?: string;
  // The two counts the engagement is made of, kept apart: a share carries a
  // post beyond its author's followers, a like does not.
  reposts: number;
  likes: number;
  media?: PostMedia[];
};

export type PressSide = {
  articles: PressArticle[];
  // Everything the world published in the period, not only the three shown.
  articles_count: number;
  engagement: number;
};

// A week reads a news cycle; a month reads a season of one. The two are the
// same aggregation over a different bucket, so they share everything below.
export type Grain = 'week' | 'month';

export type PressPeriod = {
  grain: Grain;
  // For a week this is the ISO week year, which is not always the calendar
  // year of the Monday.
  year: number;
  // The ISO week number, or the month from 1 to 12.
  index: number;
  // The Monday, or the first of the month.
  start: string;
  // One per press: two where two are compared, one where an edition reads a
  // single list.
  sides: PressSide[];
};

export type TwoPressesInput = {
  established: PressDay[];
  cooperative: PressDay[];
};

// One side per press: an edition with a single list reads one.
export type PressesInput = { sides: PressDay[][] };

const engagementOf = (record: SnapshotRecord): number =>
  (record.likes ?? 0) + (record.reposts ?? 0);

// The three a column shows: the most relayed first, each a different article
// and, where the period allows it, a different outlet. An article collected on
// several days is one article; a single outlet holding all three slots would
// report its own period rather than the period.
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

// Which bucket a day falls in, and what that bucket is called. The week's
// year comes from its Thursday, so a week straddling New Year belongs to one
// year only; a month's is simply the calendar year.
const bucketOf = (day: string, grain: Grain): { year: number; index: number; start: string } => {
  const date = dateOfYmd(day);
  if (grain === 'month') {
    return {
      year: date.getFullYear(),
      index: date.getMonth() + 1,
      start: `${day.slice(0, 7)}-01`,
    };
  }
  return { year: isoWeekYearOf(date), index: isoWeekOf(date), start: ymdOf(mondayOf(date)) };
};

// Each press world ranked on its own, period by period, across everything the
// snapshots cover. No classification: who published, when, how much it was
// relayed, and the sentence itself — the four things the snapshots record.
export const twoPressesOf = (
  input: TwoPressesInput | PressesInput,
  grain: Grain = 'week',
): PressPeriod[] => {
  const sides: PressDay[][] =
    'sides' in input ? input.sides : [input.established, input.cooperative];
  const periods = new Map<
    string,
    { year: number; index: number; start: string; sides: ReturnType<typeof emptySide>[] }
  >();

  sides.forEach((days, side) => {
    for (const { day, records } of days) {
      const { year, index, start } = bucketOf(day, grain);
      const key = `${year}-${String(index).padStart(2, '0')}`;

      const entry = periods.get(key) ?? {
        year,
        index,
        start,
        sides: sides.map(() => emptySide()),
      };
      const bucket = entry.sides[side];
      if (!bucket) continue;

      for (const record of records) {
        bucket.count += 1;
        bucket.engagement += engagementOf(record);
        const text = plainText(record.text ?? '');
        if (text.length === 0) continue;
        bucket.articles.push({
          handle: record.screen_name,
          text,
          day,
          engagement: engagementOf(record),
          reposts: record.reposts ?? 0,
          likes: record.likes ?? 0,
          ...(record.avatar_url ? { avatar: record.avatar_url } : {}),
          ...(record.publication_id ? { uri: record.publication_id } : {}),
        });
      }
      periods.set(key, entry);
    }
  });

  return [...periods.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, entry]) => ({
      grain,
      year: entry.year,
      index: entry.index,
      start: entry.start,
      sides: entry.sides.map((side) => ({
        articles: pick(side.articles),
        articles_count: side.count,
        engagement: side.engagement,
      })) as [PressSide, PressSide],
    }));
};
