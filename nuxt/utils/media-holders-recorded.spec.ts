// The record as it stands, checked against the titles the French review
// actually carries. An entry naming a title the review does not carry, or
// making a claim without saying where it came from, fails here rather than
// reaching a reader.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { holdersAsRead, type MediaHolder } from './media-holders';

const read = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../server/assets/revue-de-l-annee/${name}`, import.meta.url), 'utf8'));

const recorded = (): MediaHolder[] => read('media-holders.json') as MediaHolder[];

const frenchHandles = (): string[] => {
  const map = read('topic-map.json') as {
    lists: { list: string; map: { outlets?: { handle: string }[] } }[];
  };
  const french = map.lists.find((one) => one.list.includes('presse-francaise'));

  return (french?.map.outlets ?? []).map((outlet) => outlet.handle);
};

describe('the holdings recorded for the French press', () => {
  it('names only titles the review carries, and says where each claim came from', () => {
    expect(() => holdersAsRead(recorded(), frenchHandles())).not.toThrow();
  });

  it('dates each source one way, so no claim borrows the date of another', () => {
    const dated = new Map<string, Set<string>>();
    for (const { source, asOf } of recorded()) {
      dated.set(source, (dated.get(source) ?? new Set()).add(asOf));
    }

    expect([...dated].map(([source, dates]) => [source, [...dates]])).toEqual([
      ['https://www.monde-diplomatique.fr/cartes/PPA', ['2027-01-01']],
      ['https://github.com/mdiplo/Medias_francais', ['2024-12-17']],
    ]);
  });

  it('reads as a list, so an empty record is a record and not a failure', () => {
    expect(Array.isArray(recorded())).toBe(true);
  });
});
