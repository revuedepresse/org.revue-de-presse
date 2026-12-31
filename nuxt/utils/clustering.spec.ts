import { describe, expect, it } from 'vitest';
import { kmeans, distinctiveTerms, vocabularyOf } from './clustering';

// Three tight groups in two dimensions, far apart.
const groups = [
  [0, 0], [0.1, 0], [0, 0.1],
  [10, 10], [10.1, 10], [10, 10.1],
  [0, 10], [0.1, 10], [0, 10.1],
].map((v) => Float32Array.from(v));

describe('kmeans', () => {
  it('finds the groups that are there', () => {
    const { assignment } = kmeans(groups, { k: 3, seed: 1 });
    expect(new Set(assignment).size).toBe(3);
    expect(assignment[0]).toBe(assignment[1]);
    expect(assignment[0]).toBe(assignment[2]);
    expect(assignment[3]).toBe(assignment[4]);
    expect(assignment[0]).not.toBe(assignment[3]);
  });

  it('gives the same answer twice, so a rebuild does not reshuffle the map', () => {
    const a = kmeans(groups, { k: 3, seed: 7 });
    const b = kmeans(groups, { k: 3, seed: 7 });
    expect(a.assignment).toEqual(b.assignment);
  });

  it('returns one centroid per cluster, of the right width', () => {
    const { centroids } = kmeans(groups, { k: 3, seed: 1 });
    expect(centroids).toHaveLength(3);
    expect(centroids[0]).toHaveLength(2);
  });

  it('puts a centroid at the middle of its group', () => {
    const { centroids, assignment } = kmeans(groups, { k: 3, seed: 1 });
    const mine = centroids[assignment[3]!]!;
    expect(mine[0]).toBeCloseTo(10.03, 1);
  });

  it('asks for no more clusters than there are points', () => {
    const { centroids } = kmeans(groups.slice(0, 2), { k: 5, seed: 1 });
    expect(centroids.length).toBeLessThanOrEqual(2);
  });

  it('leaves a single point its own cluster', () => {
    const { assignment } = kmeans([Float32Array.from([1, 1])], { k: 1, seed: 1 });
    expect(assignment).toEqual([0]);
  });
});

describe('distinctiveTerms', () => {
  const docs = [
    'grève des cheminots et syndicats mobilisés',
    'syndicats et grève dans les transports',
    'bombardements et victimes civiles à Gaza',
    'Gaza sous les bombardements, nouvelles victimes',
  ];
  const assignment = [0, 0, 1, 1];

  it('names each cluster by what only it talks about', () => {
    const terms = distinctiveTerms(docs, assignment, 2);
    expect(terms[0]?.join(' ')).toContain('grève');
    expect(terms[1]?.join(' ')).toContain('gaza');
  });

  it('does not hand a cluster a word every cluster uses', () => {
    const terms = distinctiveTerms(docs, assignment, 2);
    expect(terms[0]).not.toContain('et');
    expect(terms[1]).not.toContain('et');
  });

  it('returns a term list per cluster, longest-scoring first', () => {
    const terms = distinctiveTerms(docs, assignment, 2);
    expect(terms).toHaveLength(2);
    expect(terms[0]!.length).toBeGreaterThan(0);
  });
});

describe('vocabularyOf', () => {
  it('counts each word of the corpus, as the terms were counted', () => {
    const counts = vocabularyOf(['Le train part', 'Les trains partent', 'un train']);
    expect(counts.get('train')).toBe(2);
    expect(counts.get('trains')).toBe(1);
  });

  it('leaves out the words the clustering already treats as grammar', () => {
    expect(vocabularyOf(['le la les train']).has('les')).toBe(false);
  });
});

describe('distinctiveTerms — a document placed nowhere', () => {
  it('counts no term of an article the naming left out', () => {
    const terms = distinctiveTerms(['gaza gaza gaza', 'promotion promotion'], [0, -1], 1, {
      take: 3,
    });
    expect(terms[0]).toContain('gaza');
    expect(terms[0]).not.toContain('promotion');
  });
});

describe('words that are grammar rather than subject matter', () => {
  const words = (text: string): string[] => [...vocabularyOf([text]).keys()];

  it('keeps out the persons of être the list had missed', () => {
    // « suis » reached the map as a keyword of its own and read as one:
    // "2 publications contiennent « suis »".
    expect(words('je suis nous sommes vous êtes tu es il était ils seront')).toEqual([]);
  });

  it('keeps out the other verbs every piece of prose carries', () => {
    expect(words('elle avait ils avaient on peut nous devons je veux elle allait')).toEqual([]);
  });

  it('keeps out a verb carrying its pronoun behind a hyphen', () => {
    // « adonnez-vous » came from a sign-up line, not from the news.
    expect(words('adonnez-vous abonnez-vous dites-le allons-y')).toEqual([]);
  });

  it('keeps out the courtesies of a post that thanks its readers', () => {
    expect(words('merci bonjour bravo svp')).toEqual([]);
  });

  it('keeps the subjects that merely look like them', () => {
    // A rule that reached these would cost more than the noise it removes:
    // a chain, an average and a drawing are all things the year was about.
    expect(words('chaîne moyenne dessin élèves')).toEqual(
      expect.arrayContaining(['chaîne', 'moyenne', 'dessin', 'élèves']),
    );
  });
});
