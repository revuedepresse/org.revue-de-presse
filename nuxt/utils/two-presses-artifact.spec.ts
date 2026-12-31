import { describe, expect, it } from 'vitest';
import {
  buildTwoPresses,
  openingPeriods,
  quotedPeriods,
  type TwoPressesArtifact,
} from './two-presses-artifact';
import type { PressPeriod } from './two-presses';
import type { SnapshotRecord } from './year-review';

const rec = (handle: string, text: string, likes: number): SnapshotRecord => ({
  screen_name: handle,
  likes,
  reposts: 0,
  date: `${handle}-${likes}`,
  text,
});

const input = {
  established: [
    { day: '2025-06-16', records: [rec('afp.com', 'Un an plus tôt', 400)] },
    { day: '2026-06-15', records: [rec('lemonde.fr', 'Une du Monde', 900)] },
  ],
  cooperative: [{ day: '2026-06-16', records: [rec('disclose.ngo', 'Enquête', 500)] }],
};

describe('buildTwoPresses', () => {
  it('reports the span it covers, oldest Monday first', () => {
    const built = buildTwoPresses(input);
    expect(built.span).toEqual({ from: '2025-06-16', to: '2026-06-15' });
  });

  it('names the two worlds, so the page does not hard-code them', () => {
    const built = buildTwoPresses(input);
    expect(built.presses.map((p) => p.list)).toEqual(['presse-francaise', 'medias-societaires-coop-medias']);
  });

  it('carries every week of the collection, not one year of it', () => {
    expect(buildTwoPresses(input).weeks.map((w) => [w.year, w.index])).toEqual([
      [2025, 25],
      [2026, 25],
    ]);
  });

  it('carries the same collection grouped by month', () => {
    expect(buildTwoPresses(input).months.map((m) => [m.year, m.index])).toEqual([
      [2025, 6],
      [2026, 6],
    ]);
  });

  it('counts the same articles under both grains', () => {
    const built = buildTwoPresses(input);
    const weekly = built.weeks.reduce((n, w) => n + w.sides[0]!.articles_count, 0);
    const monthly = built.months.reduce((n, m) => n + m.sides[0]!.articles_count, 0);
    expect(monthly).toBe(weekly);
  });

  it('stores each week once, leaving the echo to be looked up', () => {
    const built = buildTwoPresses(input);
    expect(JSON.stringify(built)).not.toContain('"echo"');
    // Both weeks are present, so the view model can pair them itself.
    expect(built.weeks).toHaveLength(2);
  });
});

describe('what the page has to carry to show one week', () => {
  const period = (grain: 'week' | 'month', year: number, index: number): PressPeriod => ({
    grain,
    year,
    index,
    start: '2026-12-21',
    sides: [
      {
        articles: [{ handle: 'a.fr', text: 'un titre', day: '2026-12-21', engagement: 9, reposts: 5, likes: 4 }],
        articles_count: 40,
        engagement: 900,
      },
      {
        articles: [{ handle: 'b.fr', text: 'un autre', day: '2026-12-22', engagement: 7, reposts: 4, likes: 3 }],
        articles_count: 12,
        engagement: 300,
      },
    ],
  });

  const whole: TwoPressesArtifact = {
    span: { from: '2025-01-06', to: '2026-12-21' },
    presses: [
      { list: 'presse-francaise', label: 'Médias français' },
      { list: 'medias-societaires-coop-medias', label: 'Coop-médias' },
    ],
    weeks: [period('week', 2025, 52), period('week', 2026, 51), period('week', 2026, 52)],
    months: [period('month', 2026, 12)],
  };

  it('keeps every period, so the weeks still read as a year', () => {
    const slim = quotedPeriods(whole, ['week-2026-52']);

    expect(slim.weeks).toHaveLength(3);
    expect(slim.months).toHaveLength(1);
    expect(slim.span).toEqual(whole.span);
  });

  it('keeps the figures of every period, which is what the bars are drawn from', () => {
    const slim = quotedPeriods(whole, ['week-2026-52']);
    const other = slim.weeks[0]!;

    expect(other.sides[0]!.articles_count).toBe(40);
    expect(other.sides[0]!.engagement).toBe(900);
    expect(other.start).toBe('2026-12-21');
  });

  it('carries the quotes of the periods asked for, and of no other', () => {
    const slim = quotedPeriods(whole, ['week-2026-52', 'month-2026-12']);

    expect(slim.weeks[2]!.sides[0]!.articles).toHaveLength(1);
    expect(slim.months[0]!.sides[1]!.articles).toHaveLength(1);
    expect(slim.weeks[0]!.sides[0]!.articles).toEqual([]);
    expect(slim.weeks[1]!.sides[1]!.articles).toEqual([]);
  });

  it('names the period a reader opens on, with the week it echoes', () => {
    // The scrubber starts where the record does, so the opening is the
    // oldest period, not the newest.
    expect(openingPeriods(whole)).toEqual([
      'week-2025-52',
      'week-2024-52',
      'month-2026-12',
      'month-2025-12',
    ]);
  });

  it('asks for nothing when there is nothing collected', () => {
    expect(openingPeriods({ ...whole, weeks: [], months: [] })).toEqual([]);
  });
});

describe('the opening of a review that reads one year', () => {
  const periodOf = (grain: 'week' | 'month', year: number, index: number) => ({
    grain,
    year,
    index,
    start: `${year}-01-05`,
    sides: [
      { articles: [], articles_count: 1, engagement: 1 },
      { articles: [], articles_count: 1, engagement: 1 },
    ],
  });

  const artifact = {
    span: { from: '2025-03-03', to: '2026-12-21' },
    presses: [
      { list: 'presse-francaise', label: 'A' },
      { list: 'medias-societaires-coop-medias', label: 'B' },
    ],
    weeks: [periodOf('week', 2025, 10), periodOf('week', 2026, 1), periodOf('week', 2026, 2)],
    months: [periodOf('month', 2025, 3), periodOf('month', 2026, 1)],
  } as unknown as TwoPressesArtifact;

  it('opens on the first period of the year it reads, not of the record', () => {
    expect(openingPeriods(artifact, 2026)).toContain('week-2026-1');
    expect(openingPeriods(artifact, 2026)).toContain('month-2026-1');
    expect(openingPeriods(artifact, 2026)).not.toContain('week-2025-10');
  });

  it('keeps the quotes of the period an address names, and of its echo', () => {
    const weeks = [
      periodOf('week', 2025, 10),
      periodOf('week', 2026, 1),
      { ...periodOf('week', 2026, 10), start: '2026-03-02' },
    ] as unknown as PressPeriod[];

    expect(openingPeriods({ ...artifact, weeks }, 2026, '2026-03-02')).toEqual(
      expect.arrayContaining(['week-2026-10', 'week-2025-10', 'month-2026-1']),
    );
    expect(openingPeriods({ ...artifact, weeks }, 2026, '2019-01-07')).toContain('week-2026-1');
  });

  it('keeps the period that one echoes a year earlier', () => {
    expect(openingPeriods(artifact, 2026)).toContain('week-2025-1');
  });

  it('opens on the start of the record when no year is named', () => {
    expect(openingPeriods(artifact)).toContain('week-2025-10');
  });
});
