// k-means over sentence embeddings, and the terms that tell clusters apart.
//
// Deterministic by construction: the seed drives k-means++ initialisation, so
// a rebuild of the artifact produces the same map rather than reshuffling
// every region under the reader.

import { ENCLITIC, STOP, prng, seedCentroids, sqDistance } from './ports/clustering';
import type { Clustering } from './ports/clustering';

export type { Clustering } from './ports/clustering';

export const kmeans = (
  points: ArrayLike<number>[],
  { k, seed = 1, rounds = 40 }: { k: number; seed?: number; rounds?: number },
): Clustering => {
  if (points.length === 0) return { assignment: [], centroids: [] };

  const random = prng(seed);
  const width = points[0]?.length ?? 0;
  let centroids = seedCentroids(points, Math.min(k, points.length), random);
  let assignment = new Array<number>(points.length).fill(0);

  for (let round = 0; round < rounds; round += 1) {
    let moved = false;

    points.forEach((point, index) => {
      let best = 0;
      let bestDistance = Infinity;
      centroids.forEach((centroid, c) => {
        const d = sqDistance(point, centroid);
        if (d < bestDistance) {
          bestDistance = d;
          best = c;
        }
      });
      if (assignment[index] !== best) moved = true;
      assignment[index] = best;
    });

    const sums = centroids.map(() => new Array<number>(width).fill(0));
    const counts = centroids.map(() => 0);
    points.forEach((point, index) => {
      const c = assignment[index] as number;
      counts[c] = (counts[c] ?? 0) + 1;
      const sum = sums[c] as number[];
      for (let i = 0; i < width; i += 1) sum[i] = (sum[i] ?? 0) + (point[i] as number);
    });

    centroids = centroids.map((centroid, c) =>
      (counts[c] ?? 0) === 0
        ? centroid
        : (sums[c] as number[]).map((total) => total / (counts[c] as number)),
    );

    if (!moved && round > 0) break;
  }

  return { assignment, centroids };
};

const tokens = (text: string): string[] =>
  (text.toLowerCase().match(/[\p{L}][\p{L}'’-]{2,}/gu) ?? [])
    .map((word) => word.replace(/['’-]+$/, ''))
    .filter((word) => word.length > 2 && !STOP.has(word) && !ENCLITIC.test(word));

// Class-based TF-IDF: a term scores for a cluster by how much that cluster
// uses it against how much every cluster does. A word all clusters share —
// the stopwords the list above misses — scores near zero everywhere.
export const distinctiveTerms = (
  docs: string[],
  assignment: number[],
  clusters: number,
  { take = 6 }: { take?: number } = {},
): string[][] => {
  const perCluster = Array.from({ length: clusters }, () => new Map<string, number>());
  const overall = new Map<string, number>();

  docs.forEach((doc, index) => {
    const cluster = assignment[index];
    if (cluster === undefined || cluster < 0 || cluster >= clusters) return;
    const bag = perCluster[cluster] as Map<string, number>;
    for (const term of tokens(doc)) {
      bag.set(term, (bag.get(term) ?? 0) + 1);
      overall.set(term, (overall.get(term) ?? 0) + 1);
    }
  });

  const everything = [...overall.values()].reduce((sum, n) => sum + n, 0) || 1;

  return perCluster.map((bag) => {
    const size = [...bag.values()].reduce((sum, n) => sum + n, 0) || 1;
    return [...bag.entries()]
      .map(([term, n]) => {
        const here = n / size;
        const anywhere = (overall.get(term) ?? 0) / everything;
        return { term, score: here * Math.log(here / anywhere + 1e-9) };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, take)
      .map((row) => row.term);
  });
};

// How often the corpus writes each word, by the same tokenising the terms
// are counted with: what tells a plural from a name that ends in s.
export const vocabularyOf = (docs: string[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const doc of docs) {
    for (const term of tokens(doc)) counts.set(term, (counts.get(term) ?? 0) + 1);
  }
  return counts;
};
