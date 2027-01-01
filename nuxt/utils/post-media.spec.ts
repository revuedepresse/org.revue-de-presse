import { describe, expect, it } from 'vitest';
import {
  MOST_PICTURE_BYTES,
  PictureRefused,
  atUriOf,
  keptAt,
  mediaOf,
  newestFirst,
  pictureAt,
} from './post-media';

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
        kind: 'picture',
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

  it('says a post carries none where there is nothing to show', () => {
    // A shape is no longer required: the API withholds it for every link
    // card's picture and for some published ones, and refusing those hid
    // about five in six of the pictures this asset could show. What is
    // still refused is an embed with no picture in it.
    expect(mediaOf({ embed: { $type: 'app.bsky.embed.external#view' } })).toEqual([]);
    expect(mediaOf({})).toEqual([]);
  });

  it('keeps a picture the API gave no shape for, unshaped', () => {
    const [picture] = mediaOf({
      embed: { $type: 'app.bsky.embed.images#view', images: [{ thumb: 't', fullsize: 'f' }] },
    });

    expect(picture).toEqual({ thumb: 't', full: 'f', alt: '', kind: 'picture' });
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

describe('the pictures a post shows that were being left out', () => {
  // Shapes copied from what the API answered for posts this asset already
  // holds, not invented: a link card keeps its picture under external.thumb,
  // states no proportions and offers no alt.
  const linkCard = {
    embed: {
      $type: 'app.bsky.embed.external#view',
      external: {
        uri: 'https://www.alternatives-economiques.fr/departs-retraite-decote-plein-boom/00114252',
        title: 'Les départs en retraite avec décote sont en plein boom',
        description: 'Le nombre de salariés du privé qui partent avec des pénalités…',
        thumb:
          'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:baubqpcuoesmvjiimxlers3v/bafkreieseebcotpoq2kgrmkwlhpk',
      },
    },
  };

  it('reaches the picture a link card shows, which is most of what was missed', () => {
    const [picture] = mediaOf(linkCard);

    expect(picture?.thumb).toContain('bafkreieseebcotpoq2kgrmkwlhpk');
    expect(picture?.kind).toBe('link');
  });

  it('states no proportions for it, rather than inventing some', () => {
    const [picture] = mediaOf(linkCard);

    expect(picture?.width).toBeUndefined();
    expect(picture?.height).toBeUndefined();
  });

  it('keeps an ordinary picture whose proportions the API did not state', () => {
    const noRatio = {
      embed: {
        $type: 'app.bsky.embed.images#view',
        images: [{ thumb: 'https://cdn.bsky.app/t.jpg', fullsize: 'https://cdn.bsky.app/f.jpg' }],
      },
    };

    const [picture] = mediaOf(noRatio);

    expect(picture?.full).toBe('https://cdn.bsky.app/f.jpg');
    expect(picture?.kind).toBe('picture');
    expect(picture?.height).toBeUndefined();
  });

  it('still states them when the API does', () => {
    const withRatio = {
      embed: {
        $type: 'app.bsky.embed.images#view',
        images: [
          {
            thumb: 'https://cdn.bsky.app/t.jpg',
            fullsize: 'https://cdn.bsky.app/f.jpg',
            alt: 'une photo',
            aspectRatio: { width: 1200, height: 800 },
          },
        ],
      },
    };

    expect(mediaOf(withRatio)[0]).toEqual({
      thumb: 'https://cdn.bsky.app/t.jpg',
      full: 'https://cdn.bsky.app/f.jpg',
      alt: 'une photo',
      kind: 'picture',
      width: 1200,
      height: 800,
    });
  });

  it('passes over a link card that carries no picture at all', () => {
    const bare = {
      embed: { $type: 'app.bsky.embed.external#view', external: { uri: 'https://x.test', title: 'x' } },
    };

    expect(mediaOf(bare)).toEqual([]);
  });
});

describe('a picture taken from the CDN', () => {
  const ADDRESS = 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:abc/bafkrei';
  const jpeg = (body: BodyInit, headers: Record<string, string> = {}): Response =>
    new Response(body, { headers: { 'content-type': 'image/jpeg', ...headers } });

  it('is asked for as a JPEG, without following it elsewhere', async () => {
    const asked: { address: string; init?: RequestInit }[] = [];
    const body = await pictureAt(ADDRESS, {}, async (address, init) => {
      asked.push({ address, init });
      return jpeg('picture');
    });
    expect(Buffer.from(body).toString()).toBe('picture');
    expect(asked[0]?.init?.redirect).toBe('error');
    expect(asked[0]?.address).toBe(`${ADDRESS}@jpeg`);
  });

  it('is refused when it is no picture', async () => {
    const page = async (): Promise<Response> =>
      new Response('<script>', { headers: { 'content-type': 'text/html' } });
    await expect(pictureAt(ADDRESS, {}, page)).rejects.toBeInstanceOf(PictureRefused);
  });

  it('is refused when it is larger than any picture', async () => {
    const large = async (): Promise<Response> => jpeg(new Uint8Array(MOST_PICTURE_BYTES + 1));
    await expect(pictureAt(ADDRESS, {}, large)).rejects.toBeInstanceOf(PictureRefused);
  });

  it('is filed only when it is the CDN’s', () => {
    expect(keptAt(ADDRESS)).toBe('thumbnail/did:plc:abc/bafkrei.jpeg');
    expect(keptAt(ADDRESS.replace('cdn.bsky.app', 'evil.example'))).toBeUndefined();
    expect(keptAt(ADDRESS.replace('https:', 'http:'))).toBeUndefined();
  });
});
