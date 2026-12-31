import { describe, expect, it } from 'vitest';
import { familyLabels, familyOfRegion, regionCentres } from './topic-families';
import { customClusterer } from './adapters/custom/clustering';

describe('regionCentres', () => {
  it('places a region at the middle of its own articles, on a unit square', () => {
    const centres = regionCentres(
      [
        [0, 0],
        [2, 0],
        [10, 10],
        [10, 12],
      ],
      [0, 0, 1, 1],
      2,
    );
    expect(centres[0]).toEqual([0, 0]);
    expect(centres[1]).toEqual([1, 1]);
  });

  it('leaves a region no article landed in at the middle', () => {
    const centres = regionCentres(
      [
        [0, 0],
        [4, 4],
      ],
      [0, 2],
      3,
    );
    expect(centres[1]).toEqual([0.5, 0.5]);
  });
});

describe('familyOfRegion', () => {
  // Two knots of subjects with empty space between them: a family is the
  // neighbourhood a reader sees, so the grouping is read off the map.
  const places: [number, number][] = [
    [0.02, 0.04],
    [0.05, 0.01],
    [0.0, 0.08],
    [0.95, 0.92],
    [0.9, 0.99],
    [0.99, 0.95],
  ];

  it('gathers the subjects that sit together', () => {
    const of = familyOfRegion(places, 2, customClusterer);
    expect(of[0]).toBe(of[1]);
    expect(of[1]).toBe(of[2]);
    expect(of[3]).toBe(of[4]);
    expect(of[4]).toBe(of[5]);
    expect(of[0]).not.toBe(of[3]);
  });

  it('gives the same answer on every build', () => {
    expect(familyOfRegion(places, 2, customClusterer)).toEqual(familyOfRegion(places, 2, customClusterer));
  });

  it('asks for no more families than there are subjects', () => {
    expect(new Set(familyOfRegion(places.slice(0, 2), 5, customClusterer)).size).toBeLessThanOrEqual(2);
  });
});

describe('familyLabels', () => {
  it('refuses the word of a subject, its own subjects included', () => {
    const labels = familyLabels([['gaza', 'israël', 'guerre']], {
      taken: ['Gaza', 'Iran'],
      leading: ['Gaza'],
    });
    // "Gaza" names a subject inside this family: a heading that repeats one
    // of its own rows tells the reader nothing about the other seven.
    expect(labels[0]).toBe('israël');
  });

  it('puts a thing before the adjective made from it', () => {
    const labels = familyLabels([['russe', 'poutine']], {
      taken: [],
      leading: ['Russie'],
    });
    expect(labels[0]).toBe('poutine');
  });

  it('never gives two families the same name', () => {
    const labels = familyLabels(
      [
        ['guerre', 'frappes'],
        ['guerre', 'climat'],
      ],
      { taken: [], leading: ['Gaza', 'Climat'] },
    );
    expect(labels[0]).toBe('guerre');
    expect(labels[1]).toBe('climat');
  });

  it('falls back on the subject that carried the family when every word is spoken for', () => {
    const labels = familyLabels([['droite', 'paris']], {
      taken: ['droite', 'Paris'],
      leading: ['droite'],
    });
    expect(labels[0]).toBe('droite');
  });
});
