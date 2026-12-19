import { describe, expect, it } from 'vitest';
import { compareYears, sharedWindowFor } from './year-review-comparison';
import { aggregateYear, type YearReviewAggregate } from './year-review';

// An aggregate whose standings are exactly these handles, in this order.
// One appearance each, on consecutive days, so the order is the rank order.
const aggregateWith = (handles: string[], year = 2026): YearReviewAggregate =>
  aggregateYear({
    year,
    list: 'fr',
    days: handles.map((handle, i) => ({
      day: `${year}-01-${String(i + 1).padStart(2, '0')}`,
      // Earlier handles get more appearances, so rank follows the array order.
      records: Array.from({ length: handles.length - i }, () => ({
        screen_name: handle,
        likes: 1,
        reposts: 0,
        date: `${year}-01-${String(i + 1).padStart(2, '0')}T09:00:00`,
      })),
    })),
  });

describe('sharedWindowFor', () => {
  it('spans 4 March to 18 December, the window both years carry', () => {
    expect(sharedWindowFor(2026)).toEqual({
      from: '2026-03-04',
      to: '2026-12-18',
      days: 290,
    });
  });

  it('is the same length in both years, so no weighting is needed', () => {
    expect(sharedWindowFor(2025).days).toBe(sharedWindowFor(2026).days);
  });
});

describe('compareYears', () => {
  it('reports an outlet that gained rank as held, with positive movement', () => {
    const c = compareYears(aggregateWith(['a', 'b'], 2025), aggregateWith(['b', 'a'], 2026));
    const b = c.movements.find((m) => m.handle === 'b')!;
    expect(b.status).toBe('held');
    expect(b.rankBefore).toBe(2);
    expect(b.rankAfter).toBe(1);
    expect(b.movement).toBe(1);
  });

  it('reports an outlet absent from the later year as left, with no movement', () => {
    const c = compareYears(
      aggregateWith(['a', 'gone'], 2025),
      aggregateWith(['a'], 2026),
    );
    const gone = c.movements.find((m) => m.handle === 'gone')!;
    expect(gone.status).toBe('left');
    expect(gone.rankAfter).toBeUndefined();
    expect(gone.movement).toBeUndefined();
  });

  it('reports an outlet new to the later year as entered', () => {
    const c = compareYears(aggregateWith(['a'], 2025), aggregateWith(['a', 'new'], 2026));
    expect(c.movements.find((m) => m.handle === 'new')!.status).toBe('entered');
  });

  it('emits no NaN or Infinity anywhere, whatever is missing', () => {
    const c = compareYears(aggregateWith(['gone'], 2025), aggregateWith(['new'], 2026));
    expect(JSON.stringify(c)).not.toMatch(/NaN|Infinity|null/);
  });

  it('names both years and the shared window of the later one', () => {
    const c = compareYears(aggregateWith(['a'], 2025), aggregateWith(['a'], 2026));
    expect(c.years).toEqual([2025, 2026]);
    expect(c.sharedWindow.days).toBe(290);
  });
});
