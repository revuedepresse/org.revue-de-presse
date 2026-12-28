import { describe, expect, it } from 'vitest';
import { aggregateYear, engagementOf, type SnapshotRecord } from './year-review';

// A day's records, written compactly: [handle, likes, reposts, timestamp?].
const day = (d: string, rows: [string, number, number, string?][]) => ({
  day: d,
  records: rows.map(
    ([h, lk, rp, ts]): SnapshotRecord => ({
      screen_name: h,
      likes: lk,
      reposts: rp,
      date: ts ?? `${d}T09:00:00`,
    }),
  ),
});

describe('engagementOf', () => {
  it('weights reposts double, as the 2025 edition did', () => {
    expect(
      engagementOf({ screen_name: 'a', likes: 10, reposts: 3, date: '2026-01-01T09:00:00' }),
    ).toBe(16);
  });
});

describe('aggregateYear', () => {
  it('counts appearances, not days times ten, on a short day', () => {
    const a = aggregateYear({
      year: 2026,
      list: 'medias-societaires-coop-medias',
      days: [day('2026-01-01', [['x', 1, 0], ['y', 1, 0]])],
    });
    expect(a.coverage.collectedDays).toBe(1);
    expect(a.coverage.appearances).toBe(2);
    expect(a.coverage.daysShortOfTen).toBe(1);
    expect(a.standings.find((s) => s.handle === 'x')!.shareOfAppearances).toBeCloseTo(0.5);
  });

  it('separates appearances from days present when an outlet holds two slots', () => {
    const a = aggregateYear({
      year: 2026,
      list: 'presse-francaise',
      days: [day('2026-01-01', [['afp.com', 1, 0], ['afp.com', 2, 0]])],
    });
    const afp = a.standings.find((s) => s.handle === 'afp.com')!;
    expect(afp.appearances).toBe(2);
    expect(afp.daysPresent).toBe(1);
    expect(afp.longestStreak).toBe(1);
  });

  it('counts a streak in consecutive days, and breaks it on a gap', () => {
    const a = aggregateYear({
      year: 2026,
      list: 'presse-francaise',
      days: [
        day('2026-01-01', [['x', 1, 0]]),
        day('2026-01-02', [['x', 1, 0]]),
        day('2026-01-04', [['x', 1, 0]]),
      ],
    });
    expect(a.standings[0]!.longestStreak).toBe(2);
    expect(a.standings[0]!.firstDay).toBe('2026-01-01');
    expect(a.standings[0]!.lastDay).toBe('2026-01-04');
  });

  it('buckets the clock from each record timestamp, skipping unparsable ones', () => {
    const a = aggregateYear({
      year: 2026,
      list: 'presse-francaise',
      days: [
        day('2026-01-01', [
          ['x', 1, 0, '2026-01-01T17:23:12'],
          ['y', 1, 0, 'not-a-date'],
        ]),
      ],
    });
    expect(a.clock.byHour[17]).toBe(1);
    expect(a.clock.byHour.reduce((s, n) => s + n, 0)).toBe(1);
    expect(a.clock.byHour).toHaveLength(24);
    expect(a.clock.byWeekday).toHaveLength(7);
  });

  it('never carries post text or publication ids into the aggregate', () => {
    const a = aggregateYear({
      year: 2026,
      list: 'presse-francaise',
      days: [
        {
          day: '2026-01-01',
          records: [
            {
              screen_name: 'x',
              likes: 1,
              reposts: 0,
              date: '2026-01-01T09:00:00',
              text: 'SECRET',
              publication_id: 'at://SECRET',
            },
          ],
        },
      ],
    });
    expect(JSON.stringify(a)).not.toContain('SECRET');
  });
});

describe('the ranking an aggregate was built from', () => {
  it('records the ranking it was given', () => {
    // A first-sighting aggregate that called itself end-of-day would let a
    // grid cell compare one ranking against the other without saying so.
    const aggregate = aggregateYear({
      year: 2026,
      list: 'medias-societaires-coop-medias',
      ranking: 'first-sighting',
      days: [{ day: '2026-04-01', records: [] }],
    });

    expect(aggregate.ranking).toBe('first-sighting');
  });

  it('defaults to the end-of-day ranking, the one every list carries', () => {
    const aggregate = aggregateYear({
      year: 2026,
      list: 'presse-francaise',
      days: [{ day: '2026-04-01', records: [] }],
    });

    expect(aggregate.ranking).toBe('end-of-day');
  });
});
