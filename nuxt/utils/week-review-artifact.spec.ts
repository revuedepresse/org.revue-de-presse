import { describe, expect, it } from 'vitest';
import { PUBLISHER_LIST_IDS } from './publisher-lists';
import type { SnapshotRecord } from './year-review';
import { buildWeekReview } from './week-review-artifact';

const rec = (screen_name: string): SnapshotRecord => ({
  screen_name,
  likes: 1,
  reposts: 0,
  date: `${screen_name}-d`,
});

const day = (d: string, handles: string[]) => ({ day: d, records: handles.map(rec) });

const input = () => ({
  years: [2025, 2026] as [number, number],
  days: {
    fr: {
      2025: [day('2025-06-16', ['a', 'b'])],
      2026: [day('2026-06-15', ['b', 'c'])],
    },
    'coop-medias': { 2025: [], 2026: [day('2026-06-15', ['d'])] },
    'fr-coop-medias': { 2025: [], 2026: [] },
  },
});

describe('buildWeekReview', () => {
  it('carries one entry per list, in registry order', () => {
    expect(buildWeekReview(input()).lists.map((l) => l.list)).toEqual(PUBLISHER_LIST_IDS);
  });

  it('pairs the two years by ISO week number', () => {
    // 2025-06-16 is week 25 of 2025; 2026-06-15 is week 25 of 2026.
    const fr = buildWeekReview(input()).lists.find((l) => l.list === 'fr');
    const w25 = fr?.weeks.find((w) => w.week === 25);
    expect(w25?.years[0]?.entries.map((e) => e.handle)).toEqual(['a', 'b']);
    expect(w25?.years[1]?.entries.map((e) => e.handle)).toEqual(['b', 'c']);
  });

  it('leaves a week empty for a year that has no data for it, rather than shifting', () => {
    // Collection began in March 2025, so the first nine weeks of 2025 are
    // genuinely absent. A week view should show the gap, not hide it.
    const fr = buildWeekReview(input()).lists.find((l) => l.list === 'fr');
    const w2 = fr?.weeks.find((w) => w.week === 2);
    expect(w2?.years).toEqual([undefined, undefined]);
    expect(w2?.collected).toBe(false);
  });

  it('marks a week collected when either year has it', () => {
    const coop = buildWeekReview(input()).lists.find((l) => l.list === 'coop-medias');
    expect(coop?.weeks.find((w) => w.week === 25)?.collected).toBe(true);
    expect(coop?.weeks.find((w) => w.week === 25)?.years[0]).toBeUndefined();
  });

  it('spans every ISO week a year can have', () => {
    const fr = buildWeekReview(input()).lists.find((l) => l.list === 'fr');
    expect(fr?.weeks.map((w) => w.week)).toEqual(
      Array.from({ length: 53 }, (_, i) => i + 1),
    );
  });

  it('names both years in order', () => {
    expect(buildWeekReview(input()).years).toEqual([2025, 2026]);
  });

  it('ships no post text and no publication id', () => {
    const serialised = JSON.stringify(buildWeekReview(input()));
    expect(serialised).not.toContain('publication_id');
    expect(serialised).not.toContain('"text"');
  });

  it('reports which media a week holds in both years, and which in one', () => {
    const w25 = buildWeekReview(input())
      .lists.find((l) => l.list === 'fr')
      ?.weeks.find((w) => w.week === 25);
    // b is in both years, a only in 2025, c only in 2026.
    expect(w25?.held).toEqual(['b']);
    expect(w25?.only).toEqual([['a'], ['c']]);
  });
});
