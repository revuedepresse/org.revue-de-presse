// The table of keywords arrives in the order the map drew it, which answers
// "what moved most" and nothing else. A reader looking for one word reads
// alphabetically; a reader asking what fell reads the change from the most
// negative up.

import { describe, expect, it } from 'vitest';
import { sortedBy, type SortKey } from '../../src/utils/table-sorting';

const rows = [
  { label: 'climat', delta: -12, articles: 40 },
  { label: 'Éducation', delta: 7, articles: 10 },
  { label: 'covid19', delta: 0, articles: 25 },
  { label: 'covid2', delta: 3, articles: 5 },
];

const labels = (key: SortKey, up: boolean) =>
  sortedBy(rows, key, up, 'fr-FR').map((row) => row.label);

describe('ordering the table', () => {
  it('leaves the order the map gave when nothing is asked', () => {
    expect(sortedBy(rows, undefined, true, 'fr-FR')).toEqual(rows);
  });

  it('reads a word alphabetically, accents in their place', () => {
    expect(labels('label', true)).toEqual(['climat', 'covid2', 'covid19', 'Éducation']);
  });

  it('counts inside a word rather than spelling them', () => {
    // 'covid19' after 'covid2' is the numeric reading; by character it comes first.
    expect(labels('label', true).indexOf('covid2')).toBeLessThan(
      labels('label', true).indexOf('covid19'),
    );
  });

  it('turns the word order round', () => {
    expect(labels('label', false)).toEqual(['Éducation', 'covid19', 'covid2', 'climat']);
  });

  it('reads the change from the steepest fall up', () => {
    expect(labels('delta', true)).toEqual(['climat', 'covid19', 'covid2', 'Éducation']);
  });

  it('and from the steepest rise down', () => {
    expect(labels('delta', false)).toEqual(['Éducation', 'covid2', 'covid19', 'climat']);
  });

  it('never touches the rows it was given', () => {
    const before = rows.map((row) => row.label);
    sortedBy(rows, 'delta', true, 'fr-FR');
    expect(rows.map((row) => row.label)).toEqual(before);
  });
});
