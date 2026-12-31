import { describe, expect, it } from 'vitest';
import { carriersPerRegion } from './topic-map-carriers';
import type { TopicPublicationsArtifact } from './topic-publications';

const post = (handle: string) => ({ handle, text: 'x', at: '2026-01-01T09:00:00', likes: 0, reposts: 0 });

const artifact: TopicPublicationsArtifact = {
  years: [2025, 2026],
  posts: [post('lemonde.fr'), post('afp.com'), post('lemonde.fr'), post('humanite.fr')],
  lists: [
    { list: 'presse-francaise', regions: { '0': [0, 1, 2], '1': [3] } },
    { list: 'medias-societaires-coop-medias', regions: { '0': [3] } },
  ],
};

describe('how many titles carried a keyword', () => {
  it('counts each outlet once, however often it published', () => {
    const counted = carriersPerRegion(artifact, 'presse-francaise');
    expect(counted.get(0)).toBe(2);
  });

  it('counts the list asked for, not another', () => {
    expect(carriersPerRegion(artifact, 'medias-societaires-coop-medias').get(0)).toBe(1);
  });

  it('answers nothing for a list the record does not hold', () => {
    const narrow = { ...artifact, lists: [artifact.lists[0]!] };
    expect(carriersPerRegion(narrow, 'medias-societaires-coop-medias').size).toBe(0);
  });
});
