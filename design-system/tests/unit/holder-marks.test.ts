import { describe, expect, it } from 'vitest';
import { holderMarks } from '../../src/utils/holder-marks';

const outlets = [
  { handle: 'lemonde.fr', x: 10, y: 10 },
  { handle: 'telerama.bsky.social', x: 30, y: 10 },
  { handle: 'lefigaro.fr', x: 90, y: 90 },
];

const holders = [
  {
    id: 'someone',
    label: 'Someone',
    kind: 'person' as const,
    holds: [{ what: 'group', share: 78 }],
    source: 's',
    asOf: '2024-12-17', recorded: '2026-12-29',
  },
  {
    id: 'group',
    label: 'A group',
    kind: 'group' as const,
    holds: [
      { what: 'lemonde.fr', share: 100 },
      { what: 'telerama.bsky.social' },
    ],
    source: 's',
    asOf: '2024-12-17', recorded: '2026-12-29',
  },
  {
    id: 'other',
    label: 'Another',
    kind: 'family' as const,
    holds: [{ what: 'lefigaro.fr', share: 100 }],
    source: 's',
    asOf: '2024-12-17', recorded: '2026-12-29',
  },
];

describe('the holders drawn beside the titles they hold', () => {
  it('draws the holder nobody holds, not the companies between', () => {
    expect(holderMarks(holders, outlets).map((mark) => mark.id)).toEqual(['someone', 'other']);
  });

  it('stands near the titles it holds, so the link is short', () => {
    const [someone] = holderMarks(holders, outlets);

    // Between Le Monde and Télérama, which sit at x 10 and x 30, give or
    // take the step that keeps it off them.
    expect(Math.hypot(someone!.x - 20, someone!.y - 10)).toBeLessThan(9);
  });

  it('stands clear of a title it holds alone, rather than under it', () => {
    const [other] = holderMarks(
      holders.filter((holder) => holder.id === 'other'),
      outlets,
    );

    // Le Figaro is at 90, 90: a holder drawn there is behind the mark it
    // explains, which is the same as not being drawn.
    expect(Math.hypot(other!.x - 90, other!.y - 90)).toBeGreaterThan(4);
  });

  it('steps away from the middle of the drawing, not across it', () => {
    const [other] = holderMarks(
      holders.filter((holder) => holder.id === 'other'),
      outlets,
    );

    // The titles sit at 10..90, so their middle is near 43: a holder of the
    // far one belongs further out, never back over the other marks.
    expect(other!.x).toBeGreaterThan(90);
    expect(other!.y).toBeGreaterThan(90);
  });

  it('links to every title it holds, however far down the chain', () => {
    const [someone] = holderMarks(holders, outlets);

    expect(someone!.holds).toEqual(['lemonde.fr', 'telerama.bsky.social']);
  });

  it('names the chain it holds a title through, for the reader who asks', () => {
    const [someone] = holderMarks(holders, outlets);

    expect(someone!.through['lemonde.fr']).toEqual(['A group']);
  });

  it('leaves out a holder whose titles the drawing does not place', () => {
    expect(holderMarks(holders, [{ handle: 'lefigaro.fr', x: 1, y: 1 }]).map((one) => one.id)).toEqual(
      ['other'],
    );
  });
});
