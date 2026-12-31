// Where the titles stand when the map is arranged by who holds them. Every
// other arrangement puts the subjects first and lets a title follow the
// subjects it carries; this one inverts that, because the question it
// answers is about the titles.

import { describe, expect, it } from 'vitest';
import { holderHomes } from '../../src/utils/holder-homes';

const field = { width: 100, height: 100 };

const holders = [
  {
    id: 'one',
    label: 'One',
    kind: 'person' as const,
    holds: [{ what: 'a.fr' }, { what: 'b.fr' }],
    source: 's',
    asOf: '2024-12-17',
    recorded: '2026-12-29',
  },
  {
    id: 'two',
    label: 'Two',
    kind: 'group' as const,
    holds: [{ what: 'c.fr' }],
    source: 's',
    asOf: '2024-12-17',
    recorded: '2026-12-29',
  },
];

const outlets = ['a.fr', 'b.fr', 'c.fr', 'loose.fr'];

const apart = (one: { x: number; y: number }, other: { x: number; y: number }): number =>
  Math.hypot(one.x - other.x, one.y - other.y);

describe('arranging the titles by who holds them', () => {
  it('gives every title a home, held or not', () => {
    const homes = holderHomes(holders, outlets, field);

    expect([...homes.keys()].toSorted()).toEqual(['a.fr', 'b.fr', 'c.fr', 'loose.fr']);
  });

  it('puts the titles one holder holds nearer each other than the rest', () => {
    const homes = holderHomes(holders, outlets, field);
    const together = apart(homes.get('a.fr')!, homes.get('b.fr')!);

    expect(together).toBeLessThan(apart(homes.get('a.fr')!, homes.get('c.fr')!));
  });

  it('keeps the titles nobody holds away from the ones that are held', () => {
    const homes = holderHomes(holders, outlets, field);
    const held = apart(homes.get('a.fr')!, homes.get('b.fr')!);

    expect(apart(homes.get('loose.fr')!, homes.get('a.fr')!)).toBeGreaterThan(held);
  });

  it('keeps every title inside the field', () => {
    for (const spot of holderHomes(holders, outlets, field).values()) {
      expect(spot.x).toBeGreaterThanOrEqual(0);
      expect(spot.x).toBeLessThanOrEqual(field.width);
      expect(spot.y).toBeGreaterThanOrEqual(0);
      expect(spot.y).toBeLessThanOrEqual(field.height);
    }
  });

  it('answers with nothing to arrange when no holding is recorded', () => {
    expect(holderHomes([], outlets, field).size).toBe(0);
  });
});

describe('a title held through a chain of companies', () => {
  const chain = [
    {
      id: 'person',
      label: 'A person',
      kind: 'person' as const,
      holds: [{ what: 'company' }],
      source: 's',
      asOf: '2024-12-17',
      recorded: '2026-12-29',
    },
    {
      id: 'company',
      label: 'A company',
      kind: 'group' as const,
      holds: [{ what: 'a.fr' }],
      source: 's',
      asOf: '2024-12-17',
      recorded: '2026-12-29',
    },
  ];

  it('gathers it under the person at the end of the chain, not under both', () => {
    // The company is held by the person, so it is no cell of its own. Two
    // cells for one chain make a grid of three where two are owed, and the
    // title is placed twice with only the last kept.
    const homes = holderHomes(chain, ['a.fr', 'other.fr'], field);

    expect(homes.get('a.fr')!.y).toBe(homes.get('other.fr')!.y);
  });
});
