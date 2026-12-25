import { describe, it, expect } from 'vitest';
import { mondayOf, isoWeekId, isoWeekIdOfYmd } from './weeks';

describe('mondayOf', () => {
  it('maps every day of a week to its Monday', () => {
    // 2026-10-26 is a Monday.
    for (let offset = 0; offset < 7; offset += 1) {
      const day = new Date(2026, 9, 26 + offset);
      expect(mondayOf(day).getTime()).toBe(new Date(2026, 9, 26).getTime());
    }
  });

  it('keeps a Monday unchanged', () => {
    expect(mondayOf(new Date(2026, 9, 26)).getTime()).toBe(new Date(2026, 9, 26).getTime());
  });
});

describe('isoWeekId', () => {
  it('numbers the backfill week as 2026-W44', () => {
    expect(isoWeekId(new Date(2026, 9, 26))).toBe('2026-W44');
    expect(isoWeekId(new Date(2026, 10, 1))).toBe('2026-W44');
  });

  it('assigns the Sunday before to the previous week', () => {
    expect(isoWeekId(new Date(2026, 9, 25))).toBe('2026-W43');
  });

  it('pads single-digit weeks', () => {
    // 2026-01-01 is a Thursday: week 1 of 2026 starts Monday 2025-12-29.
    expect(isoWeekId(new Date(2025, 11, 29))).toBe('2026-W01');
  });

  it('keeps early January days in the previous ISO week-year', () => {
    // 2027-01-01 is a Friday: it belongs to 2026's last week.
    expect(isoWeekId(new Date(2027, 0, 1))).toBe('2026-W53');
  });
});

describe('isoWeekIdOfYmd', () => {
  it('parses the date as a plain calendar date', () => {
    expect(isoWeekIdOfYmd('2026-10-28')).toBe('2026-W44');
    expect(isoWeekIdOfYmd('2026-10-24')).toBe('2026-W43');
  });
});
