import { describe, expect, it } from 'vitest';
import { customClusterer } from '../custom/clustering';
import { mlClusterer } from './clustering';

const groups = [
  [0, 0], [0.1, 0], [0, 0.1],
  [10, 10], [10.1, 10], [10, 10.1],
  [0, 10], [0.1, 10], [0, 10.1],
].map((value) => Float32Array.from(value));

describe('mlClusterer', () => {
  it('is deterministic for a fixed seed', () => {
    const options = { k: 3, seed: 7 };
    expect(mlClusterer.cluster(groups, options)).toEqual(mlClusterer.cluster(groups, options));
  });

  it('matches the custom result on the tight-groups fixture', () => {
    const options = { k: 3, seed: 1 };
    const expected = customClusterer.cluster(groups, options);
    const actual = mlClusterer.cluster(groups, options);
    expect(actual.assignment).toEqual(expected.assignment);
    expect(actual.centroids).toHaveLength(expected.centroids.length);
    actual.centroids.forEach((centroid, index) => {
      centroid.forEach((value, dimension) => {
        expect(value).toBeCloseTo(expected.centroids[index]?.[dimension] ?? 0, 8);
      });
    });
  });

  it('handles empty input and caps the cluster count at the point count', () => {
    expect(mlClusterer.cluster([], { k: 3, seed: 1 })).toEqual({
      assignment: [],
      centroids: [],
    });
    expect(mlClusterer.cluster(groups.slice(0, 2), { k: 5, seed: 1 }).centroids).toHaveLength(2);
    expect(mlClusterer.cluster([Float32Array.from([1, 1])], { k: 1, seed: 1 }).assignment).toEqual([0]);
  });
});
