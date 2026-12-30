import { kmeans } from 'ml-kmeans';
import {
  prng,
  seedCentroids,
  type Clusterer,
  type Clustering,
} from '../../ports/clustering';

export const mlClusterer: Clusterer = {
  cluster: (points, { k, seed = 1, rounds = 40 }): Clustering => {
    if (points.length === 0) return { assignment: [], centroids: [] };

    const data = points.map((point) => Array.from(point));
    const count = Math.max(1, Math.min(k, data.length));
    const initial = seedCentroids(data, count, prng(seed));
    if (initial.length < count || rounds <= 0) {
      return { assignment: new Array<number>(data.length).fill(0), centroids: initial };
    }

    const result = kmeans(data, count, {
      initialization: initial,
      maxIterations: rounds,
      seed,
    });
    return { assignment: result.clusters, centroids: result.centroids };
  },
};
