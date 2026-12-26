import { describe, expect, it } from 'vitest';
import { familyLabels, familyOfRegion, regionCentres } from './topic-families';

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
    const of = familyOfRegion(places, 2);
    expect(of[0]).toBe(of[1]);
    expect(of[1]).toBe(of[2]);
    expect(of[3]).toBe(of[4]);
    expect(of[4]).toBe(of[5]);
    expect(of[0]).not.toBe(of[3]);
  });

  it('gives the same answer on every build', () => {
    expect(familyOfRegion(places, 2)).toEqual(familyOfRegion(places, 2));
  });

  it('asks for no more families than there are subjects', () => {
    expect(new Set(familyOfRegion(places.slice(0, 2), 5)).size).toBeLessThanOrEqual(2);
  });
});

describe('familyLabels', () => {
  it('names a family with the leading word of its own subjects', () => {
    const labels = familyLabels([['gaza', 'israël', 'guerre']], {
      taken: ['Gaza', 'Iran'],
      owned: [['Gaza', 'Iran']],
      fallback: ['Gaza'],
    });
    expect(labels[0]).toBe('gaza');
  });

  it('refuses the word of a subject that belongs to another family', () => {
    const labels = familyLabels([['climat', 'pluies', 'chaleur']], {
      taken: ['Climat', 'Chaleur'],
      owned: [['Chaleur']],
      fallback: ['Chaleur'],
    });
    // "climat" is another family's subject: taking it would point the reader
    // at a family this one does not hold.
    expect(labels[0]).toBe('pluies');
  });

  it('puts a thing before the adjective made from it', () => {
    const labels = familyLabels([['russe', 'prison']], {
      taken: [],
      owned: [[]],
      fallback: ['Russie'],
    });
    expect(labels[0]).toBe('prison');
  });

  it('never gives two families the same name', () => {
    const labels = familyLabels(
      [
        ['guerre', 'frappes'],
        ['guerre', 'climat'],
      ],
      { taken: [], owned: [[], []], fallback: ['Gaza', 'Climat'] },
    );
    expect(labels[0]).toBe('guerre');
    expect(labels[1]).toBe('climat');
  });

  it('falls back on the subject that carried the family when no word is left', () => {
    const labels = familyLabels([['iran']], {
      taken: ['Iran'],
      owned: [[]],
      fallback: ['Gaza'],
    });
    expect(labels[0]).toBe('Gaza');
  });
});
