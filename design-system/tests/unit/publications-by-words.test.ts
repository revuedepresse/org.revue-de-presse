import { describe, expect, it } from 'vitest';
import { partitionByWords } from '../../src/utils/publications-by-words';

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
