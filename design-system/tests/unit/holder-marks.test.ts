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
    recorded: '2026-12-29',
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
    recorded: '2026-12-29',
  },
  {
    id: 'other',
    label: 'Another',
    kind: 'family' as const,
    holds: [{ what: 'lefigaro.fr', share: 100 }],
    source: 's',
    recorded: '2026-12-29',
  },
];

describe('the holders drawn beside the titles they hold', () => {
  it('draws the holder nobody holds, not the companies between', () => {
    expect(holderMarks(holders, outlets).map((mark) => mark.id)).toEqual(['someone', 'other']);
  });

  it('stands where the titles it holds stand, so the link is short', () => {
    const [someone] = holderMarks(holders, outlets);

    // Between Le Monde and Télérama, which sit at x 10 and x 30.
    expect(someone!.x).toBeCloseTo(20);
    expect(someone!.y).toBeCloseTo(10);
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
