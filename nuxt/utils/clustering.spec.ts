import { describe, expect, it } from 'vitest';
import { kmeans, distinctiveTerms } from './clustering';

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
