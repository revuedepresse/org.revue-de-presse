import { describe, expect, it } from 'vitest';
import { saysWord, wordsOfLabel } from '@design-system/utils/publications-by-words';
import publications from '../server/assets/revue-de-l-annee/topic-map-publications.us.json';
import usMap from '../server/assets/revue-de-l-annee/topic-map.us.json';
import { KEYWORD_RENAMES, currentKeyword } from './keyword-renames';

const { regions, families } = usMap.lists[0]!.map;
const labels = regions.map((region) => region.label);
const held = new Map(Object.entries(publications.lists[0]!.regions));

const saying = (word: string, year: number): number => {
  const region = regions.find((one) => one.label === word);
  return (held.get(String(region?.id)) ?? [])
    .map((at) => publications.posts[at]!)
    .filter((post) => post.at.startsWith(String(year)))
    .filter((post) => wordsOfLabel(word).some((one) => saysWord(post.text, one))).length;
};

describe('the keywords given a better word', () => {
  it.each(KEYWORD_RENAMES['en-US'])('calls %s %s, on the map too', (was, is) => {
    expect(currentKeyword(was, 'en-US')).toBe(is);
    expect(labels).toContain(is);
    expect(labels).not.toContain(was);
  });

  it('leaves every other word alone, and the other edition’s', () => {
    expect(currentKeyword('court', 'en-US')).toBe('court');
    expect(currentKeyword('agents', 'fr-FR')).toBe('agents');
  });

  it.each(usMap.years.flatMap((year) => labels.map((label) => [label, year] as const)))(
    '%s is a word its publications of %i write',
    (label, year) => {
      expect(saying(label, year)).toBeGreaterThan(0);
    },
  );

  it('gives no two keywords one word, nor a family the word of a keyword', () => {
    expect(new Set(labels).size).toBe(labels.length);
    for (const family of families) expect(labels).not.toContain(family.label);
  });
});
