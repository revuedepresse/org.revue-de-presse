import { describe, expect, it } from 'vitest';
import { partitionByWords, saysWord, wordsOfLabel } from '../../src/utils/publications-by-words';

const post = (id: string, body: string) => ({
  id,
  authorName: 'A',
  authorHandle: 'a.fr',
  body,
  publishedAt: new Date('2026-05-05T10:00:00'),
  metrics: { replies: 0, reposts: 0, likes: 0 },
});

describe('the publications a subject names', () => {
  it('puts the ones that say the word first, keeping their order', () => {
    const { named, others } = partitionByWords(
      [post('1', 'du porc en Bretagne'), post('2', 'le loup est revenu'), post('3', 'des loups')],
      ['loup'],
    );
    expect(named.map((card) => card.id)).toEqual(['2', '3']);
    expect(others.map((card) => card.id)).toEqual(['1']);
  });

  it('reads past the accents and the capitals', () => {
    const { named } = partitionByWords([post('1', 'La Grève générale')], ['grève']);
    expect(named).toHaveLength(1);
    const { named: bare } = partitionByWords([post('1', 'une greve')], ['grève']);
    expect(bare).toHaveLength(1);
  });

  it('does not take a word inside another for the word', () => {
    const { named, others } = partitionByWords([post('1', 'une louptitude')], ['loup']);
    expect(named).toHaveLength(0);
    expect(others).toHaveLength(1);
  });

  it('counts any of the words the subject goes by', () => {
    const { named } = partitionByWords(
      [post('1', 'la meute'), post('2', 'rien du tout')],
      ['loup', 'meute'],
    );
    expect(named.map((card) => card.id)).toEqual(['1']);
  });

  it('names nothing when it is given no words', () => {
    const { named, others } = partitionByWords([post('1', 'le loup')], []);
    expect(named).toHaveLength(0);
    expect(others).toHaveLength(1);
  });
});

// One matcher and one way of reading a keyword's words, so that what the map
// counts under a keyword and what the panel lists under it cannot drift
// apart: the drawing said 222 where the list held 73.
describe('the words a keyword goes by', () => {
  it('reads a label written with any of the separators the map uses', () => {
    expect(wordsOfLabel('gaza, israël')).toEqual(['gaza', 'israël']);
    expect(wordsOfLabel('santé / hôpital')).toEqual(['santé', 'hôpital']);
    expect(wordsOfLabel('climat · chaleur')).toEqual(['climat', 'chaleur']);
    expect(wordsOfLabel('loup')).toEqual(['loup']);
  });

  it('says whether a publication says a word, plural and accents included', () => {
    expect(saysWord('des loups en Isère', 'loup')).toBe(true);
    expect(saysWord('une louptitude', 'loup')).toBe(false);
    expect(saysWord('la santé', 'sante')).toBe(true);
    expect(saysWord('le climatique', 'climat')).toBe(false);
  });
});
