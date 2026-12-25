import { describe, expect, it } from 'vitest';
import { buildBundle, snapshotFilename } from './year-review-bundle';
import { aggregateYear, type SnapshotRecord } from './year-review';

const oneDay = [
  {
    day: '2026-01-01',
    records: [
      { screen_name: 'x', likes: 10, reposts: 2, date: '2026-01-01T09:00:00' },
      { screen_name: 'y', likes: 4, reposts: 1, date: '2026-01-01T17:00:00' },
    ] as SnapshotRecord[],
  },
];

const agg2025 = aggregateYear({
  year: 2025,
  list: 'fr',
  days: [
    {
      day: '2025-03-04',
      records: [{ screen_name: 'x', likes: 1, reposts: 0, date: '2025-03-04T09:00:00' }],
    },
  ],
});

describe('snapshotFilename', () => {
  it('names a snapshot file the way the collection writes it', () => {
    expect(snapshotFilename('2026-12-01', 'coop-medias')).toBe(
      '2026-12-01.coop-medias.end-of-day.json',
    );
    expect(snapshotFilename('2026-12-01', 'fr')).toBe('2026-12-01.fr.end-of-day.json');
  });

  it('names a first-sighting snapshot, which the grid reads too', () => {
    // The collection writes one file per ranking. Hard-coding end-of-day here
    // is why the grid could only ever have had one column.
    expect(snapshotFilename('2026-12-01', 'coop-medias', 'first-sighting')).toBe(
      '2026-12-01.coop-medias.first-sighting.json',
    );
  });
});

describe('buildBundle', () => {
  it('carries a comparison only when a previous year was given', () => {
    expect(buildBundle({ year: 2025, list: 'fr', days: oneDay }).comparison).toBeUndefined();
    expect(
      buildBundle({ year: 2026, list: 'fr', days: oneDay, previousWindowed: agg2025 }).comparison,
    ).toBeDefined();
  });

  it('emits chart geometry ready to render', () => {
    const b = buildBundle({ year: 2026, list: 'fr', days: oneDay });
    expect(b.charts.clock.bars).toHaveLength(24);
    expect(b.charts.monthly.series.length).toBeGreaterThan(0);
    expect(b.charts.topOutlets.bars.length).toBeGreaterThan(0);
  });

  it('ships no post text or publication id', () => {
    const b = buildBundle({
      year: 2026,
      list: 'fr',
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
    expect(JSON.stringify(b)).not.toContain('SECRET');
    expect(JSON.stringify(b)).not.toContain('at://');
  });

  it('keeps the clock at 24 bars however thin the data', () => {
    const b = buildBundle({
      year: 2026,
      list: 'fr',
      days: [{ day: '2026-01-01', records: [] }],
    });
    expect(b.charts.clock.bars).toHaveLength(24);
    expect(JSON.stringify(b)).not.toMatch(/NaN|Infinity/);
  });
});
