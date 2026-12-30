import { describe, expect, it } from 'vitest';
import { buildBundle, snapshotFilename } from './year-review-bundle';
import { aggregateYear, type SnapshotRecord } from './year-review';
import { customChartGeometry } from './adapters/custom/geometry';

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
  list: 'presse-francaise',
  days: [
    {
      day: '2025-03-04',
      records: [{ screen_name: 'x', likes: 1, reposts: 0, date: '2025-03-04T09:00:00' }],
    },
  ],
});

describe('snapshotFilename', () => {
  it('names a snapshot file the way the collection writes it', () => {
    expect(snapshotFilename('2026-12-01', 'medias-societaires-coop-medias')).toBe(
      '2026-12-01.coop-medias.end-of-day.json',
    );
    expect(snapshotFilename('2026-12-01', 'presse-francaise')).toBe('2026-12-01.fr.end-of-day.json');
  });

  it('names a first-sighting snapshot, which the grid reads too', () => {
    // The collection writes one file per ranking. Hard-coding end-of-day here
    // is why the grid could only ever have had one column.
    expect(snapshotFilename('2026-12-01', 'medias-societaires-coop-medias', 'first-sighting')).toBe(
      '2026-12-01.coop-medias.first-sighting.json',
    );
  });
});

const rec = (handle: string, day = '2026-01-01'): SnapshotRecord => ({
  screen_name: handle,
  likes: 1,
  reposts: 0,
  date: `${day}T09:00:00`,
});

describe('buildBundle', () => {
  it('carries a comparison only when a previous year was given', () => {
    expect(buildBundle({ geometry: customChartGeometry, year: 2025, list: 'presse-francaise', days: oneDay }).comparison).toBeUndefined();
    expect(
      buildBundle({ geometry: customChartGeometry, year: 2026, list: 'presse-francaise', days: oneDay, previousWindowed: agg2025 }).comparison,
    ).toBeDefined();
  });

  it('emits chart geometry ready to render', () => {
    const b = buildBundle({ geometry: customChartGeometry, year: 2026, list: 'presse-francaise', days: oneDay });
    expect(b.charts.clock.bars).toHaveLength(24);
  });

  it('draws one sparkline per outlet in the standings, in standings order', () => {
    // The twelve-same-coloured-lines chart is gone. Each outlet's year now
    // sits in its own table row, beside the name it belongs to.
    const b = buildBundle({
      geometry: customChartGeometry,
      year: 2026,
      list: 'presse-francaise',
      days: [
        { day: '2026-01-01', records: [rec('a'), rec('b')] },
        { day: '2026-02-01', records: [rec('a', '2026-02-01')] },
      ],
    });

    expect(b.charts.trends.map((t) => t.handle)).toEqual(
      b.aggregate.standings.map((o) => o.handle),
    );
    expect(b.charts.trends[0]?.path).toMatch(/^M[\d.,LM-]+$/);
  });

  it('scales every sparkline against one maximum it states', () => {
    // Stated rather than implied: the page tells the reader what a full-height
    // sparkline means, and the number has to come from the same place.
    const b = buildBundle({
      geometry: customChartGeometry,
      year: 2026,
      list: 'presse-francaise',
      days: [
        { day: '2026-01-01', records: [rec('a'), rec('a'), rec('b')] },
        { day: '2026-01-02', records: [rec('a', '2026-01-02')] },
      ],
    });

    // 'a' appears three times in January, 'b' once: the busiest outlet-month.
    expect(b.charts.trendMax).toBe(3);
  });

  it('no longer emits the twelve-line monthly chart', () => {
    const b = buildBundle({ geometry: customChartGeometry, year: 2026, list: 'presse-francaise', days: oneDay });
    expect(b.charts).not.toHaveProperty('monthly');
    expect(b.charts).not.toHaveProperty('topOutlets');
  });

  it('ships no post text or publication id', () => {
    const b = buildBundle({
      geometry: customChartGeometry,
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
    expect(JSON.stringify(b)).not.toContain('SECRET');
    expect(JSON.stringify(b)).not.toContain('at://');
  });

  it('keeps the clock at 24 bars however thin the data', () => {
    const b = buildBundle({
      geometry: customChartGeometry,
      year: 2026,
      list: 'presse-francaise',
      days: [{ day: '2026-01-01', records: [] }],
    });
    expect(b.charts.clock.bars).toHaveLength(24);
    expect(JSON.stringify(b)).not.toMatch(/NaN|Infinity/);
  });
});
