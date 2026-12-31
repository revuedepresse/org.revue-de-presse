import { describe, expect, it } from 'vitest';
import {
  publicationCards,
  publicationsOfRegion,
  publicationsOfRegions,
} from './topic-publications-view-model';
import type { TopicPublicationsArtifact } from './topic-publications';

const artifact: TopicPublicationsArtifact = {
  years: [2025, 2026],
  posts: [
    {
      handle: 'lemonde.fr',
      text: 'Gaza : une trêve',
      at: '2025-03-05T08:12:00',
      likes: 300,
      reposts: 40,
      avatar: 'https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:a/x@jpeg',
      url: 'https://bsky.app/profile/did:plc:a/post/one',
    },
    { handle: 'rfi.fr', text: 'Gaza : les otages', at: '2026-01-02T19:00:00', likes: 5, reposts: 1 },
  ],
  lists: [{ list: 'presse-francaise', regions: { '0': [0, 1], '1': [1] } }],
};

describe('publicationsOfRegion', () => {
  it('answers with every post of the subject the reader opened', () => {
    expect(publicationsOfRegion(artifact, 'presse-francaise', 0)).toHaveLength(2);
  });

  it('answers nothing for a subject no article of that list fell into', () => {
    expect(publicationsOfRegion(artifact, 'presse-francaise', 7)).toEqual([]);
  });

  it('answers nothing for a list the artifact does not carry', () => {
    expect(publicationsOfRegion(artifact, 'medias-societaires-coop-medias', 0)).toEqual([]);
  });

  it('puts the most shared post first, which is the one that travelled', () => {
    const shared: TopicPublicationsArtifact = {
      ...artifact,
      posts: [
        { handle: 'a.fr', text: 'un', at: '2026-01-01T08:00:00', likes: 900, reposts: 2 },
        { handle: 'b.fr', text: 'deux', at: '2026-01-02T08:00:00', likes: 10, reposts: 50 },
        { handle: 'c.fr', text: 'trois', at: '2026-01-03T08:00:00', likes: 10, reposts: 50 },
      ],
      lists: [{ list: 'presse-francaise', regions: { '0': [0, 1, 2] } }],
    };
    const held = publicationsOfRegion(shared, 'presse-francaise', 0);
    expect(held.map((post) => post.handle)).toEqual(['c.fr', 'b.fr', 'a.fr']);
  });
});

describe('publicationsOfRegions', () => {
  it('answers with the posts of every subject a family gathers', () => {
    expect(publicationsOfRegions(artifact, 'presse-francaise', [0, 1])).toHaveLength(2);
  });

  it('counts a post once, however many of the family’s subjects hold it', () => {
    const handles = publicationsOfRegions(artifact, 'presse-francaise', [0, 1]).map((post) => post.handle);
    expect(handles).toEqual(['lemonde.fr', 'rfi.fr']);
  });

  it('ranks the family as a subject is ranked, by how far each post travelled', () => {
    const shared: TopicPublicationsArtifact = {
      ...artifact,
      posts: [
        { handle: 'a.fr', text: 'un', at: '2026-01-01T08:00:00', likes: 900, reposts: 2 },
        { handle: 'b.fr', text: 'deux', at: '2026-01-02T08:00:00', likes: 10, reposts: 50 },
        { handle: 'c.fr', text: 'trois', at: '2026-01-03T08:00:00', likes: 10, reposts: 80 },
      ],
      lists: [{ list: 'presse-francaise', regions: { '0': [0, 1], '1': [2] } }],
    };
    const held = publicationsOfRegions(shared, 'presse-francaise', [0, 1]);
    expect(held.map((post) => post.handle)).toEqual(['c.fr', 'b.fr', 'a.fr']);
  });

  it('answers nothing for a family whose subjects no article of that list fell into', () => {
    expect(publicationsOfRegions(artifact, 'presse-francaise', [7, 8])).toEqual([]);
  });
});

describe('publicationCards', () => {
  const cards = publicationCards(publicationsOfRegion(artifact, 'presse-francaise', 0));

  it('reads each post as the daily review reads one', () => {
    expect(cards[0]).toMatchObject({
      authorName: 'Lemonde',
      authorHandle: 'lemonde.fr',
      authorAvatarUrl: 'https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:a/x@jpeg',
      publicationUrl: 'https://bsky.app/profile/did:plc:a/post/one',
    });
    expect(cards[0]?.body).toContain('Gaza');
  });

  it('dates a post to the hour the collector saw it', () => {
    expect(cards[0]?.publishedAt.toISOString()).toBe(new Date('2025-03-05T08:12:00').toISOString());
  });

  it('states the reach the snapshots recorded, and claims no reply count', () => {
    expect(cards[0]?.metrics).toEqual({ replies: 0, reposts: 40, likes: 300 });
  });

  it('gives each card an id of its own, so a long list keys cleanly', () => {
    expect(new Set(cards.map((card) => card.id)).size).toBe(2);
  });
});

describe('the list of a year holds that year', () => {
  const record = (at: string) => ({
    handle: 'afp.com',
    text: 'un mot',
    at,
    likes: 1,
    reposts: 1,
  });

  it('keeps only the publications of the year being read', () => {
    const cards = publicationCards(
      [record('2025-06-08T10:41:00'), record('2026-10-22T10:32:00')],
      2026,
    );
    expect(cards).toHaveLength(1);
    expect(cards[0]?.publishedAt.getUTCFullYear()).toBe(2026);
  });

  it('keeps every year when none is asked for', () => {
    expect(
      publicationCards([record('2025-06-08T10:41:00'), record('2026-10-22T10:32:00')]),
    ).toHaveLength(2);
  });
});

describe('the pictures a card is given', () => {
  const record = {
    handle: 'telerama.bsky.social',
    at: '2026-01-27T07:03:00',
    text: 'Le dessin du jour',
    likes: '378',
    reposts: '130',
    url: 'https://bsky.app/profile/did:plc:abc/post/3lx',
    media: [
      {
        thumb: 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:abc/bafkrei',
        full: 'https://cdn.bsky.app/img/feed_fullsize/plain/did:plc:abc/bafkrei',
        alt: 'un dessin',
        width: 1200,
        height: 1712,
      },
    ],
  } as unknown as PublicationRecord;

  it('carries the proportions through, so the room is reserved before it loads', () => {
    const [card] = publicationCards([record]);

    expect(card?.illustrations).toEqual([
      {
        src: 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:abc/bafkrei',
        full: 'https://cdn.bsky.app/img/feed_fullsize/plain/did:plc:abc/bafkrei',
        alt: 'un dessin',
        width: 1200,
        height: 1712,
      },
    ]);
  });

  it('reads them from our own copies where we keep them', () => {
    // The addresses recorded point at a cache that is not ours; given a
    // place of our own, the card is told to read from there instead.
    const [card] = publicationCards([record], undefined, 'https://example.org/illustrations');

    expect(card?.illustrations?.[0]?.src).toBe(
      'https://example.org/illustrations/thumbnail/did:plc:abc/bafkrei.jpeg',
    );
    expect(card?.illustrations?.[0]?.full).toBe(
      'https://example.org/illustrations/fullsize/did:plc:abc/bafkrei.jpeg',
    );
  });

  it('says a post has a picture only when it has one', () => {
    const [with_] = publicationCards([record]);
    const [without] = publicationCards([{ ...record, media: undefined } as PublicationRecord]);

    expect(with_?.hasMedia).toBe(true);
    expect(without?.hasMedia).toBe(false);
    expect(without?.illustrations).toBeUndefined();
  });
});
