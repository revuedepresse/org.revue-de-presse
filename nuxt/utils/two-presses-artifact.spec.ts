import { describe, expect, it } from 'vitest';
import { buildTwoPresses } from './two-presses-artifact';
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
    expect(built.presses.map((p) => p.list)).toEqual(['fr', 'coop-medias']);
  });

  it('carries every week of the collection, not one year of it', () => {
    expect(buildTwoPresses(input).weeks.map((w) => [w.year, w.week])).toEqual([
      [2025, 25],
      [2026, 25],
    ]);
  });

  it('stores each week once, leaving the echo to be looked up', () => {
    const built = buildTwoPresses(input);
    expect(JSON.stringify(built)).not.toContain('"echo"');
    // Both weeks are present, so the view model can pair them itself.
    expect(built.weeks).toHaveLength(2);
  });
});
