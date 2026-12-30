import { describe, expect, it } from 'vitest';
import { naturalTermScorer } from './clustering';

const docs = [
  'grève des cheminots et syndicats mobilisés',
  'syndicats et grève dans les transports',
  'bombardements et victimes civiles à Gaza',
  'Gaza sous les bombardements, nouvelles victimes',
];

describe('naturalTermScorer', () => {
  it('returns a bounded term list per cluster and is deterministic', () => {
    const options = { take: 3 };
    const first = naturalTermScorer.score(docs, [0, 0, 1, 1], 2, options);
    const second = naturalTermScorer.score(docs, [0, 0, 1, 1], 2, options);
    expect(first).toHaveLength(2);
    first.forEach((terms) => {
      expect(terms.length).toBeLessThanOrEqual(3);
      terms.forEach((term) => expect(typeof term).toBe('string'));
    });
    expect(second).toEqual(first);
  });

  it('does not count a document placed nowhere', () => {
    const terms = naturalTermScorer.score(
      ['gaza gaza gaza', 'promotion promotion'],
      [0, -1],
      1,
      { take: 5 },
    );
    expect(terms[0]).toContain('gaza');
    expect(terms[0]).not.toContain('promotion');
  });

  it('counts vocabulary with the library tokenizer and the shared term rules', () => {
    const counts = naturalTermScorer.vocabulary(['Le train part', 'Les trains partent', 'un train']);
    expect(counts.get('train')).toBe(2);
    expect(counts.get('trains')).toBe(1);
    expect(counts.has('les')).toBe(false);
  });
});
