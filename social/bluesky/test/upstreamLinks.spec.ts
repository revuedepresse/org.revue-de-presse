import { describe, expect, it, vi } from 'vitest';
import { createUpstreamLinkResolver, locateLinks, parsePostUrl } from '../src/upstreamLinks.ts';

// The upstream post as Bluesky stores it: the text carries a SHORTENED display
// form of the link, and the real destination lives only in a link facet. Our
// upstream API hands us the text alone, which is why a reply that quotes this
// post shows `disclose.ngo/fr/article/d...` as dead characters.
const UPSTREAM_TEXT =
  '🔴 [ENQUÊTE]\n\nL’Oréal profite du travail des enfants en Égypte. À lire en accès libre 👇\n\ndisclose.ngo/fr/article/d...';
const REAL_URI =
  'https://disclose.ngo/fr/article/derriere-les-parfums-de-loreal-le-travail-des-enfants-en-egypte';

function upstreamPost(text: string, uri: string) {
  const display = 'disclose.ngo/fr/article/d...';
  const byteStart = Buffer.byteLength(text.slice(0, text.indexOf(display)), 'utf8');
  return {
    record: {
      text,
      facets: [
        {
          index: { byteStart, byteEnd: byteStart + Buffer.byteLength(display, 'utf8') },
          features: [{ $type: 'app.bsky.richtext.facet#link', uri }],
        },
      ],
    },
  };
}

describe('parsePostUrl', () => {
  it('reads the handle and record key out of a bsky.app post URL', () => {
    expect(parsePostUrl('https://bsky.app/profile/disclose.ngo/post/3n4dcn3kye22w')).toEqual({
      handle: 'disclose.ngo',
      rkey: '3n4dcn3kye22w',
    });
  });

  it('returns null for a URL that is not a post permalink', () => {
    expect(parsePostUrl('https://disclose.ngo/fr/article/whatever')).toBeNull();
  });
});

describe('createUpstreamLinkResolver', () => {
  it('pairs the shortened display text with the real destination', async () => {
    const resolveHandle = vi.fn().mockResolvedValue({ data: { did: 'did:plc:disclose' } });
    const getPosts = vi.fn().mockResolvedValue({ data: { posts: [upstreamPost(UPSTREAM_TEXT, REAL_URI)] } });

    const r = createUpstreamLinkResolver({ resolveHandle, getPosts } as never);
    const links = await r.linksFor('https://bsky.app/profile/disclose.ngo/post/3n4dcn3kye22w');

    expect(links).toEqual([{ display: 'disclose.ngo/fr/article/d...', uri: REAL_URI }]);
    expect(getPosts).toHaveBeenCalledWith({
      uris: ['at://did:plc:disclose/app.bsky.feed.post/3n4dcn3kye22w'],
    });
  });

  it('returns no links when the upstream fetch fails (graceful degradation)', async () => {
    const resolveHandle = vi.fn().mockResolvedValue({ data: { did: 'did:plc:disclose' } });
    const getPosts = vi.fn().mockRejectedValue(new Error('upstream down'));

    const r = createUpstreamLinkResolver({ resolveHandle, getPosts } as never);
    expect(await r.linksFor('https://bsky.app/profile/disclose.ngo/post/3n4dcn3kye22w')).toEqual([]);
  });

  it('returns no links when the handle cannot be resolved', async () => {
    const resolveHandle = vi.fn().mockResolvedValue({ data: {} });
    const getPosts = vi.fn();

    const r = createUpstreamLinkResolver({ resolveHandle, getPosts } as never);
    expect(await r.linksFor('https://bsky.app/profile/gone.invalid/post/3n4dcn3kye22w')).toEqual([]);
    expect(getPosts).not.toHaveBeenCalled();
  });

  it('ignores facets that are not links, such as the author mention', async () => {
    const resolveHandle = vi.fn().mockResolvedValue({ data: { did: 'did:plc:disclose' } });
    const getPosts = vi.fn().mockResolvedValue({
      data: {
        posts: [
          {
            record: {
              text: 'coucou @someone.bsky.social',
              facets: [
                {
                  index: { byteStart: 7, byteEnd: 27 },
                  features: [{ $type: 'app.bsky.richtext.facet#mention', did: 'did:plc:someone' }],
                },
              ],
            },
          },
        ],
      },
    });

    const r = createUpstreamLinkResolver({ resolveHandle, getPosts } as never);
    expect(await r.linksFor('https://bsky.app/profile/disclose.ngo/post/3n4dcn3kye22w')).toEqual([]);
  });
});

describe('locateLinks', () => {
  it('gives byte offsets, not character offsets, for the display text', () => {
    // Everything before the link is multibyte, so a character-based offset
    // would be wrong by exactly the bytes those emoji and accents add.
    const text = '3. @disclose.ngo — 🔴 Égypte 👇 disclose.ngo/fr/article/d...';
    const ranges = locateLinks(text, [{ display: 'disclose.ngo/fr/article/d...', uri: REAL_URI }]);

    const expectedStart = Buffer.byteLength(text.slice(0, text.indexOf('disclose.ngo/fr')), 'utf8');
    expect(ranges).toEqual([
      {
        byteStart: expectedStart,
        byteEnd: expectedStart + Buffer.byteLength('disclose.ngo/fr/article/d...', 'utf8'),
        uri: REAL_URI,
      },
    ]);
    // A naive char-index implementation would produce this instead.
    expect(ranges[0].byteStart).not.toBe(text.indexOf('disclose.ngo/fr'));
  });

  it('skips a display text our own truncation has already clipped away', () => {
    const text = '3. @disclose.ngo — un titre très long qui ne laisse pas la place au lien…';
    expect(locateLinks(text, [{ display: 'disclose.ngo/fr/article/d...', uri: REAL_URI }])).toEqual([]);
  });

  it('does not mistake the author mention for the link', () => {
    const text = '3. @disclose.ngo — coucou disclose.ngo/fr/article/d...';
    const [range] = locateLinks(text, [{ display: 'disclose.ngo/fr/article/d...', uri: REAL_URI }]);
    // The mention sits at byte 3; the link must be found after it, not at it.
    expect(range.byteStart).toBeGreaterThan(Buffer.byteLength('3. @disclose.ngo', 'utf8'));
  });
});

describe('a link facet that is not what it shows', () => {
  const linksOf = async (display: string, uri: string) => {
    const record = {
      text: display,
      facets: [
        {
          index: { byteStart: 0, byteEnd: Buffer.byteLength(display, 'utf8') },
          features: [{ $type: 'app.bsky.richtext.facet#link', uri }],
        },
      ],
    };
    const resolver = createUpstreamLinkResolver({
      resolveHandle: vi.fn().mockResolvedValue({ data: { did: 'did:plc:x' } }),
      getPosts: vi.fn().mockResolvedValue({ data: { posts: [{ record }] } }),
    } as never);
    return resolver.linksFor('https://bsky.app/profile/disclose.ngo/post/3n4dcn3kye22w');
  };

  it.each([
    ['a script', 'lire', 'javascript:alert(1)'],
    ['an address that is none', 'lire', 'not an address'],
    ['another host than the one shown', 'lemonde.fr/article/d...', 'https://evil.example/article/d'],
    ['a host hidden behind the one shown', 'https://lemonde.fr', 'https://lemonde.fr@evil.example/'],
    ['a longer host than the one shown', 'lemonde.fr', 'https://lemonde.fr.evil.example/'],
  ])('is dropped when it leads to %s', async (_name, display, uri) => {
    expect(await linksOf(display, uri)).toEqual([]);
  });

  it.each([
    ['lemonde.fr/article/d...', 'https://www.lemonde.fr/article/dix'],
    ['www.lemonde.fr/article…', 'https://www.lemonde.fr/article/dix'],
    ['https://lemonde.fr', 'https://lemonde.fr/'],
    ['LeMonde.fr/Une', 'https://lemonde.fr/Une'],
    ['à lire ici', 'https://lemonde.fr/article'],
  ])('is kept when %s leads where it says', async (display, uri) => {
    expect(await linksOf(display, uri)).toEqual([{ display, uri }]);
  });
});
