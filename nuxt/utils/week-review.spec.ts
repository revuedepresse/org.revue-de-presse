import { describe, expect, it } from 'vitest';
import type { SnapshotRecord } from './year-review';
import { WEEK_TOP_N, weekAggregatesOf } from './week-review';

const rec = (screen_name: string, likes = 0, reposts = 0): SnapshotRecord => ({
  screen_name,
  likes,
  reposts,
  date: `${screen_name}-d`,
});

const day = (d: string, records: SnapshotRecord[]) => ({ day: d, records });

describe('weekAggregatesOf', () => {
  it('groups days into the ISO week that contains them', () => {
    // 2026-06-15 is a Monday; 2026-06-21 the Sunday that closes its week.
    const weeks = weekAggregatesOf([
      day('2026-06-15', [rec('a')]),
      day('2026-06-21', [rec('a')]),
      day('2026-06-22', [rec('a')]),
    ]);
    expect(weeks.size).toBe(2);
    expect(weeks.get('2026-W25')?.days).toBe(2);
    expect(weeks.get('2026-W26')?.days).toBe(1);
  });

  it('names the week by its Monday', () => {
    expect(weekAggregatesOf([day('2026-06-18', [rec('a')])]).get('2026-W25')?.monday).toBe(
      '2026-06-15',
    );
  });

  it('counts an appearance per row and a day per date', () => {
    const weeks = weekAggregatesOf([
      day('2026-06-15', [rec('a'), rec('a')]),
      day('2026-06-16', [rec('a')]),
    ]);
    const entry = weeks.get('2026-W25')?.entries.find((e) => e.handle === 'a');
    expect(entry?.appearances).toBe(3);
    expect(entry?.daysPresent).toBe(2);
  });

  it('ranks by appearances, then engagement, then handle', () => {
    const weeks = weekAggregatesOf([
      day('2026-06-15', [rec('low', 1), rec('tieA', 5), rec('tieB', 5), rec('high'), rec('high')]),
    ]);
    const order = weeks.get('2026-W25')?.entries.map((e) => e.handle);
    expect(order?.[0]).toBe('high');
    // tieA and tieB are tied on both counts, so the handle decides.
    expect(order?.slice(1)).toEqual(['tieA', 'tieB', 'low']);
  });

  it('numbers ranks from one, with no gaps', () => {
    const weeks = weekAggregatesOf([day('2026-06-15', [rec('a'), rec('b'), rec('c')])]);
    expect(weeks.get('2026-W25')?.entries.map((e) => e.rank)).toEqual([1, 2, 3]);
  });

  it('keeps only the top of the week', () => {
    const many = Array.from({ length: WEEK_TOP_N + 8 }, (_, i) =>
      rec(`m${String(i).padStart(2, '0')}`, 100 - i),
    );
    expect(weekAggregatesOf([day('2026-06-15', many)]).get('2026-W25')?.entries).toHaveLength(
      WEEK_TOP_N,
    );
  });

  it('carries the ISO year and week number, which a December week may disagree with', () => {
    // 2026-12-28 is a Monday whose ISO week belongs to week-year 2026, W53.
    const weeks = weekAggregatesOf([day('2026-12-28', [rec('a')])]);
    const only = [...weeks.values()][0];
    expect(only?.year).toBe(2026);
    expect(only?.week).toBeGreaterThanOrEqual(52);
  });

  it('yields nothing for no days', () => {
    expect(weekAggregatesOf([]).size).toBe(0);
  });

  it('ignores a day whose records are empty rather than inventing a week', () => {
    expect(weekAggregatesOf([day('2026-06-15', [])]).size).toBe(0);
  });
});
