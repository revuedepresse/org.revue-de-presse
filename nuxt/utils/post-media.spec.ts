import { describe, expect, it } from 'vitest';
import { atUriOf, keptAt, mediaOf, newestFirst } from './post-media';

describe('the address a post answers to in the API', () => {
  it('reads the record out of the address a reader follows', () => {
    expect(atUriOf('https://bsky.app/profile/did:plc:abc/post/3ljk3zh')).toBe(
      'at://did:plc:abc/app.bsky.feed.post/3ljk3zh',
    );
  });

  it('refuses an address that names no record', () => {
    expect(atUriOf('https://bsky.app/profile/did:plc:abc')).toBeUndefined();
    expect(atUriOf('https://example.com/whatever')).toBeUndefined();
  });
});

describe('the media a post carries', () => {
  const withImages = {
    embed: {
      $type: 'app.bsky.embed.images#view',
      images: [
        {
          thumb: 'https://cdn.bsky.app/img/feed_thumbnail/plain/did/a@jpeg',
          fullsize: 'https://cdn.bsky.app/img/feed_fullsize/plain/did/a@jpeg',
          alt: 'un dessin',
          aspectRatio: { width: 1200, height: 1712 },
        },
      ],
    },
  };

  it('keeps the thumbnail, the full picture, its words and its shape', () => {
    expect(mediaOf(withImages)).toEqual([
      {
        thumb: 'https://cdn.bsky.app/img/feed_thumbnail/plain/did/a@jpeg',
        full: 'https://cdn.bsky.app/img/feed_fullsize/plain/did/a@jpeg',
        alt: 'un dessin',
        width: 1200,
        height: 1712,
      },
    ]);
  });

  it('reaches the pictures a quoted post carries them under', () => {
    const quoted = {
      embed: {
        $type: 'app.bsky.embed.recordWithMedia#view',
        media: withImages.embed,
      },
    };

    expect(mediaOf(quoted)).toHaveLength(1);
  });

  it('says a post carries none rather than inventing a shape', () => {
    // Without a shape nothing can reserve the room, so such a picture is
    // not recorded: a card that guesses its height is the fault being fixed.
    expect(mediaOf({ embed: { $type: 'app.bsky.embed.external#view' } })).toEqual([]);
    expect(mediaOf({})).toEqual([]);
    expect(
      mediaOf({ embed: { $type: 'app.bsky.embed.images#view', images: [{ thumb: 't', fullsize: 'f' }] } }),
    ).toEqual([]);
  });
});

describe('the order a backfill walks', () => {
  it('takes the newest first, so a run stopped early has this year', () => {
    const posts = [
      { url: 'a', at: '2025-03-04T07:00:00' },
      { url: 'b', at: '2026-12-25T07:00:00' },
      { url: 'c', at: '2026-01-02T07:00:00' },
    ];

    expect(newestFirst(posts).map((one) => one.url)).toEqual(['b', 'c', 'a']);
  });
});

describe('where a mirrored picture is kept', () => {
  // Real addresses, copied from the recorded publications: they carry no
  // extension, and the two sizes of one picture differ only by the segment
  // that names the size.
  const thumb =
    'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:oc4vdaapdvl4rpxg7szifvqv/bafkreicjw6q5upvdinxpgsq6ewwgwyzwklh64vkifnfs7l643mw3gyvc2m';
  const full =
    'https://cdn.bsky.app/img/feed_fullsize/plain/did:plc:oc4vdaapdvl4rpxg7szifvqv/bafkreicjw6q5upvdinxpgsq6ewwgwyzwklh64vkifnfs7l643mw3gyvc2m';

  it('names it by its size, the account and the content', () => {
    expect(keptAt(thumb)).toBe(
      'thumbnail/did:plc:oc4vdaapdvl4rpxg7szifvqv/bafkreicjw6q5upvdinxpgsq6ewwgwyzwklh64vkifnfs7l643mw3gyvc2m.jpeg',
    );
  });

  it('keeps the two sizes of one picture apart', () => {
    // They share a content name and differ only in the size asked for, so
    // a name built from the content alone would file one over the other.
    expect(keptAt(full)).not.toBe(keptAt(thumb));
    expect(keptAt(full)).toContain('fullsize/');
  });

  it('refuses an address it cannot name, rather than inventing one', () => {
    expect(keptAt('https://example.com/a.jpg')).toBeUndefined();
    expect(keptAt('https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:abc')).toBeUndefined();
  });
});
