import { describe, expect, it } from 'vitest';
import { compareYears, sharedWindowFor, withinSharedWindow } from './year-review-comparison';
import { aggregateYear, type SnapshotRecord, type YearReviewAggregate } from './year-review';

// An aggregate whose standings are exactly these handles, in this order.
// One appearance each, on consecutive days, so the order is the rank order.
const aggregateWith = (handles: string[], year = 2026): YearReviewAggregate =>
  aggregateYear({
    year,
    list: 'presse-francaise',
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
    // Bounds only. How many days were collected inside them is a question
    // for the data, answered by the windowed aggregates.
    expect(sharedWindowFor(2026)).toEqual({ from: '2026-03-04', to: '2026-12-18' });
  });

  it('names the same month and day in whichever year it is asked about', () => {
    // It used to also claim a day count, computed from the calendar. That
    // number was 290 in every year by construction, so the test that compared
    // two years' counts was comparing two constants and could not fail.
    expect(sharedWindowFor(2025).from.slice(5)).toBe(sharedWindowFor(2026).from.slice(5));
    expect(sharedWindowFor(2025).to.slice(5)).toBe(sharedWindowFor(2026).to.slice(5));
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
    expect(c.sharedWindow.from).toBe('2026-03-04');
    expect(c.sharedWindow.to).toBe('2026-12-18');
  });
});

describe('the shared window is applied, not merely described', () => {
  const dayList = (year: number, from: string, to: string) => {
    const out: { day: string; records: SnapshotRecord[] }[] = [];
    for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000) {
      const day = new Date(t).toISOString().slice(0, 10);
      out.push({
        day,
        records: [{ screen_name: 'a.fr', likes: 1, reposts: 0, date: `${day}T09:00:00` }],
      });
    }
    return out;
  };

  it('drops every day outside 4 March to 18 December', () => {
    const kept = withinSharedWindow(dayList(2026, '2026-01-01', '2026-12-31')).map((d) => d.day);
    expect(kept[0]).toBe('2026-03-04');
    expect(kept[kept.length - 1]).toBe('2026-12-18');
    expect(kept).toHaveLength(290);
  });

  it('reports the days each year actually holds in the window, counted from the data', () => {
    // Not a calendar constant: if a year misses collection days inside the
    // window, the page must say so rather than print 290 regardless.
    const before = aggregateYear({
      year: 2025,
      list: 'presse-francaise',
      days: withinSharedWindow(dayList(2025, '2025-03-04', '2025-12-18')),
    });
    const after = aggregateYear({
      year: 2026,
      list: 'presse-francaise',
      // Three days short inside the window.
      days: withinSharedWindow(dayList(2026, '2026-03-07', '2026-12-18')),
    });
    const c = compareYears(before, after);
    expect(c.sharedWindow.daysBefore).toBe(290);
    expect(c.sharedWindow.daysAfter).toBe(287);
    expect(c.sharedWindow.equalLength).toBe(false);
  });

  it('says the two windows are equal only when the data says so', () => {
    const days = (y: number) => withinSharedWindow(dayList(y, `${y}-01-01`, `${y}-12-31`));
    const c = compareYears(
      aggregateYear({ year: 2025, list: 'presse-francaise', days: days(2025) }),
      aggregateYear({ year: 2026, list: 'presse-francaise', days: days(2026) }),
    );
    expect(c.sharedWindow.daysBefore).toBe(290);
    expect(c.sharedWindow.daysAfter).toBe(290);
    expect(c.sharedWindow.equalLength).toBe(true);
  });
});
