import { describe, expect, it } from 'vitest';
import frenchMap from '../server/assets/revue-de-l-annee/topic-map.json';
import usMap from '../server/assets/revue-de-l-annee/topic-map.us.json';
import { KEYWORD_COUNTERPARTS, counterpartKeyword } from './keyword-counterparts';

const labelsOf = (entry: { map: { regions: { label: string }[] } }): string[] =>
  entry.map.regions.map((region) => region.label);

describe('the keyword one edition has for the other’s', () => {
  it.each(frenchMap.lists.map((entry) => [entry.list, labelsOf(entry)] as const))(
    'names only keywords the French map of %s holds',
    (_list, labels) => {
      for (const [french] of KEYWORD_COUNTERPARTS) expect(labels).toContain(french);
    },
  );

  it('names only keywords the US map holds', () => {
    const labels = usMap.lists.flatMap(labelsOf);
    for (const [, english] of KEYWORD_COUNTERPARTS) expect(labels).toContain(english);
  });

  it('gives each keyword one counterpart, and comes back to where it left', () => {
    for (const side of [0, 1] as const) {
      const words = KEYWORD_COUNTERPARTS.map((pair) => pair[side]);
      expect(new Set(words).size).toBe(words.length);
    }
    for (const [french, english] of KEYWORD_COUNTERPARTS) {
      expect(counterpartKeyword(french, 'en-US')).toBe(english);
      expect(counterpartKeyword(english, 'fr-FR')).toBe(french);
    }
  });

  it('pairs every keyword the two maps spell alike', () => {
    const us = new Set(usMap.lists.flatMap(labelsOf));
    for (const word of labelsOf(frenchMap.lists[0]!).filter((label) => us.has(label))) {
      expect(counterpartKeyword(word, 'en-US')).toBe(word);
    }
  });

  it('has none for a keyword the other edition does not follow', () => {
    expect(counterpartKeyword('Macron', 'en-US')).toBeUndefined();
    expect(counterpartKeyword('measles', 'fr-FR')).toBeUndefined();
  });

  it('writes the US keywords without a French letter or a French word', () => {
    const french = new Set(labelsOf(frenchMap.lists[0]!));
    const shared = new Set(KEYWORD_COUNTERPARTS.filter(([a, b]) => a === b).map(([, b]) => b));
    for (const word of usMap.lists.flatMap(labelsOf)) {
      expect(word).toMatch(/^[A-Za-z]+$/);
      if (!shared.has(word)) expect(french.has(word), word).toBe(false);
    }
  });
});
