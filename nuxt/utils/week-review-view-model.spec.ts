import { describe, expect, it } from 'vitest';
import type { WeekReview } from './week-review-artifact';
import { weekReviewViewModel } from './week-review-view-model';

const aggregate = (year: number, week: number, handles: string[]) => ({
  weekId: `${year}-W${String(week).padStart(2, '0')}`,
  year,
  week,
  monday: `${year}-06-15`,
  days: 7,
  appearances: handles.length * 7,
  entries: handles.map((handle, index) => ({
    handle,
    rank: index + 1,
    appearances: 7 - index,
    daysPresent: 7 - index,
    engagement: 100 - index * 10,
  })),
});

const review = (): WeekReview => ({
  years: [2025, 2026],
  lists: [
    {
      list: 'fr',
      collected: true,
      weeks: Array.from({ length: 53 }, (_, i) => {
        const week = i + 1;
        if (week === 25) {
          return {
            week,
            collected: true,
            years: [aggregate(2025, 25, ['a', 'b']), aggregate(2026, 25, ['b', 'c'])],
            held: ['b'],
            only: [['a'], ['c']],
          };
        }
        if (week === 2) {
          return {
            week,
            collected: true,
            years: [undefined, aggregate(2026, 2, ['d'])],
            held: [],
            only: [[], ['d']],
          };
        }
        return { week, collected: false, years: [undefined, undefined], held: [], only: [[], []] };
      }),
    },
  ],
});

const vm = () => weekReviewViewModel(review(), { year: 2026, list: 'fr' });

describe('weekReviewViewModel', () => {
  it('offers all 53 weeks as the scrubber', () => {
    expect(vm()?.weeks).toHaveLength(53);
    expect(vm()?.weeks[24]?.label).toBe('S25');
  });

  it('says which weeks can be compared and which hold one year only', () => {
    const weeks = vm()?.weeks ?? [];
    expect(weeks[24]?.state).toBe('both');
    expect(weeks[1]?.state).toBe('one');
    expect(weeks[0]?.state).toBe('none');
  });

  it('opens on the most recent week that holds both years', () => {
    expect(vm()?.selected).toBe(25);
  });

  it('carries both years of every week, so moving the scrubber needs no fetch', () => {
    const panel = vm()?.panels.find((p) => p.week === 25);
    expect(panel?.columns[0]?.rows.map((r) => r.handle)).toEqual(['a', 'b']);
    expect(panel?.columns[1]?.rows.map((r) => r.handle)).toEqual(['b', 'c']);
  });

  it('labels each column with its year and the Monday it began', () => {
    const panel = vm()?.panels.find((p) => p.week === 25);
    expect(panel?.columns[0]?.heading).toContain('2025');
    expect(panel?.columns[0]?.subheading).toBeTruthy();
  });

  it('marks a medium that held its place across both years', () => {
    const panel = vm()?.panels.find((p) => p.week === 25);
    expect(panel?.columns[1]?.rows.find((r) => r.handle === 'b')?.held).toBe(true);
    expect(panel?.columns[1]?.rows.find((r) => r.handle === 'c')?.held).toBe(false);
  });

  it('says in words what changed between the two years of a week', () => {
    const panel = vm()?.panels.find((p) => p.week === 25);
    expect(panel?.summary).toMatch(/1 .*(commun|maintien)/i);
  });

  it('says so for a week only one year carries', () => {
    const panel = vm()?.panels.find((p) => p.week === 2);
    expect(panel?.columns[0]?.absent).toBeTruthy();
    expect(panel?.columns[1]?.absent).toBeUndefined();
  });

  it('returns undefined for a list the artifact does not carry', () => {
    expect(weekReviewViewModel(review(), { year: 2026, list: 'coop-medias' })).toBeUndefined();
  });

  it('formats every displayed value as a string', () => {
    const row = vm()?.panels.find((p) => p.week === 25)?.columns[0]?.rows[0];
    expect(typeof row?.rank).toBe('string');
    expect(typeof row?.value).toBe('string');
  });
});
