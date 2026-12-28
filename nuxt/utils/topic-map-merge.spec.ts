// Each edition's subjects are clustered and named from its own articles: a US
// map named by what French outlets wrote is not a map of what US outlets did.
// The artifacts are therefore written one per edition and read as one.

import { describe, expect, it } from 'vitest';
import { mergeTopicMaps, mergeTopicPublications } from './topic-map-merge';

describe('two maps, one per edition, read as one', () => {
  const french = {
    years: [2025, 2026] as [number, number],
    lists: [{ list: 'presse-francaise' as const, map: { articles: 2, regions: [], edges: [] } }],
  };
  const us = {
    years: [2025, 2026] as [number, number],
    lists: [{ list: 'us' as const, map: { articles: 3, regions: [], edges: [] } }],
  };

  it('holds every list, each with the map of its own edition', () => {
    expect(mergeTopicMaps(french, us)!.lists.map((entry) => entry.list)).toEqual([
      'presse-francaise',
      'us',
    ]);
  });

  it('is the first map when there is no second', () => {
    expect(mergeTopicMaps(french, undefined)).toEqual(french);
    expect(mergeTopicMaps(undefined, us)).toEqual(us);
    expect(mergeTopicMaps(undefined, undefined)).toBeUndefined();
  });

  it('lets a list written twice be stated once, by the later file', () => {
    const second = {
      years: [2025, 2026] as [number, number],
      lists: [{ list: 'presse-francaise' as const, map: { articles: 9, regions: [], edges: [] } }],
    };

    const merged = mergeTopicMaps(french, second);
    expect(merged?.lists).toHaveLength(1);
    expect(merged?.lists[0]?.map.articles).toBe(9);
  });
});

describe('the publications behind two maps', () => {
  const french = {
    years: [2025, 2026] as [number, number],
    posts: [{ handle: 'a', text: 'un' }, { handle: 'b', text: 'deux' }],
    lists: [{ list: 'presse-francaise' as const, regions: { '0': [0], '1': [1] } }],
  } as never;
  const us = {
    years: [2025, 2026] as [number, number],
    posts: [{ handle: 'c', text: 'three' }],
    lists: [{ list: 'us' as const, regions: { '0': [0] } }],
  } as never;

  it('keeps every post, and moves the second file’s indices behind the first’s', () => {
    const merged = mergeTopicPublications(french, us)!;

    expect(merged.posts).toHaveLength(3);
    expect(merged.lists.find((entry) => entry.list === 'presse-francaise')?.regions).toEqual({
      '0': [0],
      '1': [1],
    });
    // The US region's one post is the third of the merged list, not the first.
    expect(merged.lists.find((entry) => entry.list === 'us')?.regions).toEqual({ '0': [2] });
  });

  it('is the first when there is no second', () => {
    expect(mergeTopicPublications(french, undefined)).toEqual(french);
  });
});
