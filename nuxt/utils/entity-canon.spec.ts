import { describe, expect, it } from 'vitest';
import { canonicalise } from './entity-canon';

const rows = (pairs: [string, number][]) =>
  pairs.map(([name, articles], i) => ({
    name,
    articles,
    seen: Array.from({ length: articles }, (_, k) => i * 1000 + k),
  }));

describe('canonicalise', () => {
  it('drops the article a name was quoted with', () => {
    const out = canonicalise(rows([['France', 700], ['La France', 80]]));
    expect(out.map((e) => e.name)).toEqual(['France']);
    expect(out[0]?.articles).toBe(780);
  });

  it('folds a name spelled with and without its accent', () => {
    const out = canonicalise(rows([['État', 170], ['Etat', 99]]));
    expect(out).toHaveLength(1);
    // The spelling the press used most is the one shown.
    expect(out[0]?.name).toBe('État');
    expect(out[0]?.articles).toBe(269);
  });

  it('gives a surname its full name when the press supplies one', () => {
    const out = canonicalise(rows([['Trump', 153], ['Donald Trump', 151]]));
    expect(out.map((e) => e.name)).toEqual(['Donald Trump']);
    expect(out[0]?.articles).toBe(304);
  });

  it('leaves a surname alone when two people share it', () => {
    const out = canonicalise(
      rows([['Le Pen', 100], ['Marine Le Pen', 60], ['Jean-Marie Le Pen', 40]]),
    );
    expect(out.map((e) => e.name)).toEqual(
      expect.arrayContaining(['Le Pen', 'Marine Le Pen', 'Jean-Marie Le Pen']),
    );
  });

  it('does not merge a name that merely ends in the same word', () => {
    const out = canonicalise(rows([['Gaza', 334], ['Bande de Gaza', 20]]));
    expect(out.map((e) => e.name)).toContain('Gaza');
  });

  it('leaves out the outlets, which publish the articles rather than appear in them', () => {
    const out = canonicalise(rows([['Mediapart', 102], ['Gaza', 334]]), {
      outlets: ['mediapart.fr'],
    });
    expect(out.map((e) => e.name)).toEqual(['Gaza']);
  });

  it('matches an outlet whose handle is spelled apart from the name', () => {
    const out = canonicalise(rows([['Les Jours', 112]]), { outlets: ['lesjours.fr'] });
    expect(out).toEqual([]);
  });

  it('keeps the articles of a merged name counted once', () => {
    const out = canonicalise([
      { name: 'Trump', articles: 2, seen: [1, 2] },
      { name: 'Donald Trump', articles: 2, seen: [2, 3] },
    ]);
    expect(out[0]?.articles).toBe(3);
    expect(out[0]?.seen).toEqual([1, 2, 3]);
  });

  it('orders what survives by reach', () => {
    const out = canonicalise(rows([['Gaza', 334], ['Lyon', 112], ['France', 700]]));
    expect(out.map((e) => e.name)).toEqual(['France', 'Gaza', 'Lyon']);
  });
});
