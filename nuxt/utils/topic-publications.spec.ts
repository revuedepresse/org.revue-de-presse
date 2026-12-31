import { describe, expect, it } from 'vitest';
import { buildTopicPublications, type PublicationArticle } from './topic-publications';

const article = (
  over: Partial<PublicationArticle> & Pick<PublicationArticle, 'handle' | 'text'>,
): PublicationArticle => ({
  day: '2025-03-05',
  at: '2025-03-05T08:12:00',
  lists: ['presse-francaise', 'presse-francaise-et-medias-societaires-coop-medias'],
  likes: 10,
  reposts: 2,
  engagement: 12,
  ...over,
});

const input = {
  articles: [
    article({ handle: 'lemonde.fr', text: 'Gaza : une trêve', engagement: 300, uri: 'at://did:plc:a/app.bsky.feed.post/one' }),
    article({ handle: 'humanite.fr', text: 'Gaza : les hôpitaux', engagement: 900 }),
    article({ handle: 'rfi.fr', text: 'Gaza : les otages', engagement: 50 }),
    article({ handle: 'lemonde.fr', text: 'Grève des trains', engagement: 400 }),
    article({ handle: 'mediapart.fr', text: 'Coopérative', engagement: 20, lists: ['medias-societaires-coop-medias'] }),
  ],
  assignment: [0, 0, 0, 1, 0],
  years: [2025, 2026] as [number, number],
};

const artifact = buildTopicPublications(input);
const fr = artifact.lists.find((entry) => entry.list === 'presse-francaise');
const region = (id: number) => (fr?.regions[String(id)] ?? []).map((at) => artifact.posts[at]);

describe('buildTopicPublications', () => {
  it('holds every article of a subject, not a sample of them', () => {
    expect(region(0).map((post) => post?.handle)).toHaveLength(3);
  });

  it('reads the loudest first, as the year review does everywhere else', () => {
    expect(region(0).map((post) => post?.handle)).toEqual([
      'humanite.fr',
      'lemonde.fr',
      'rfi.fr',
    ]);
  });

  it('gives a list only the articles that list ranked', () => {
    const coop = artifact.lists.find((entry) => entry.list === 'medias-societaires-coop-medias');
    expect((coop?.regions['0'] ?? []).map((at) => artifact.posts[at]?.handle)).toEqual([
      'mediapart.fr',
    ]);
  });

  it('stores a post once however many lists ranked it', () => {
    expect(artifact.posts).toHaveLength(5);
  });

  it('carries what a post card states: who, when, how it did, and where it is', () => {
    const first = region(0)[1];
    expect(first).toMatchObject({
      handle: 'lemonde.fr',
      text: 'Gaza : une trêve',
      at: '2025-03-05T08:12:00',
      likes: 10,
      reposts: 2,
      url: 'https://bsky.app/profile/did:plc:a/post/one',
    });
  });

  it('leaves an article the clustering placed nowhere out', () => {
    const stray = buildTopicPublications({
      ...input,
      articles: [article({ handle: 'lemonde.fr', text: 'Orpheline' })],
      assignment: [-1],
    });
    expect(stray.lists.flatMap((entry) => Object.keys(entry.regions))).toEqual([]);
  });

  it('states the two years it was built from', () => {
    expect(artifact.years).toEqual([2025, 2026]);
  });
});
