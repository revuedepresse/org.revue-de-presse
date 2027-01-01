import { describe, it, expect } from 'vitest';
import {
  buildUpstreamUrl,
  mapStatusToFeedItem,
  shrinkBlueskyAvatar,
  linkifyForFeed,
  type RawStatus,
} from './feed';
import { publishedFeedSources } from '../../utils/feeds';
import { isDefaultList, uidForList } from '../../utils/publisher-lists';

describe('mapStatusToFeedItem', () => {
  it('maps every legacy field one-to-one', () => {
    const raw: RawStatus = {
      screen_name: 'franceculture.fr',
      publication_id: 'at://did:plc:abc/post/123',
      url: 'https://bsky.app/profile/franceculture.fr/post/123',
      avatar_url: 'https://cdn.bsky.app/avatar.jpg',
      text: 'Lorem ipsum.',
      date: '2026-05-07T08:00:00Z',
    };

    const item = mapStatusToFeedItem(raw);

    expect(item.title).toBe('franceculture.fr');
    expect(item.id).toBe('at://did:plc:abc/post/123');
    expect(item.link).toBe('https://bsky.app/profile/franceculture.fr/post/123');
    // description carries the post text (RSS 2.0 plain-text fallback).
    expect(item.description).toBe('Lorem ipsum.');
    // content carries the avatar <img> (sized to match the on-site post card)
    // followed by the same text, linkified for <content:encoded>.
    expect(item.content).toBe(
      '<img src="https://cdn.bsky.app/avatar.jpg" width="48" height="48" alt="" /> Lorem ipsum.',
    );
    expect(item.date).toBeInstanceOf(Date);
    expect(item.date.toISOString().startsWith('2026-05-07')).toBe(true);
  });

  it('flattens nested .status (upstream shape)', () => {
    const raw: RawStatus = {
      status: {
        screen_name: 'lemonde.fr',
        publication_id: 'pub-2',
        url: 'https://bsky.app/lemonde/2',
        avatar_url: 'https://cdn.example/lemonde.jpg',
        text: 'Body.',
        date: '2026-05-07T09:00:00',
      },
    };

    const item = mapStatusToFeedItem(raw);

    expect(item.title).toBe('lemonde.fr');
    expect(item.id).toBe('pub-2');
    expect(item.description).toBe('Body.');
  });

  it('falls back to url when publication_id is missing', () => {
    const raw: RawStatus = {
      screen_name: 'x.fr',
      url: 'https://bsky.app/x/3',
      text: 'No id.',
    };

    const item = mapStatusToFeedItem(raw);

    expect(item.id).toBe('https://bsky.app/x/3');
  });

  it('returns the current date when upstream date is missing', () => {
    const raw: RawStatus = {
      screen_name: 'x.fr',
      publication_id: 'pub-4',
      url: 'https://bsky.app/x/4',
      text: 'No date.',
    };

    const item = mapStatusToFeedItem(raw);

    expect(item.date).toBeInstanceOf(Date);
    // Should be approximately now — within the last 5 seconds.
    expect(Date.now() - item.date.getTime()).toBeLessThan(5000);
  });

  it('flattens line feeds in description into single spaces', () => {
    const raw: RawStatus = {
      screen_name: 'x.fr',
      publication_id: 'pub-5',
      url: 'https://bsky.app/x/5',
      text: 'first line\nsecond line\r\nthird line',
    };

    const item = mapStatusToFeedItem(raw);

    expect(item.description).not.toMatch(/[\r\n]/);
    expect(item.description).toBe('first line second line third line');
  });

  it('strips upstream encoding artefacts via the cleanText pipeline', () => {
    const raw: RawStatus = {
      screen_name: 'x.fr',
      publication_id: 'pub-6',
      url: 'https://bsky.app/x/6',
      // - leading/trailing literal `"` (step 1)
      // - literal `\n` (step 2 → \n, then flattened to space)
      // - escaped `\'` (step 3)
      // - hex escape `\xa0` (step 4 → space)
      // - stray backslash (step 8)
      text: '"L\\\'Espagne\\xa0\\fait \\nune annonce\\"',
    };

    const item = mapStatusToFeedItem(raw);

    expect(item.description).not.toContain('\\');
    expect(item.description).not.toContain('"L\'');
    expect(item.description).toContain("L'Espagne");
    expect(item.description).toContain('fait');
    expect(item.description).toContain('une annonce');
  });

  it('preserves UTF-8 (accents, emoji) — RSS is UTF-8', () => {
    const raw: RawStatus = {
      screen_name: 'x.fr',
      publication_id: 'pub-7',
      url: 'https://bsky.app/x/7',
      text: 'café — 1er mai 🌷',
    };

    const item = mapStatusToFeedItem(raw);

    expect(item.description).toContain('café');
    expect(item.description).toContain('1er mai');
    expect(item.description).toContain('🌷');
  });

  it('applies cleanup to title and avatar URL (inlined as <img> in content), not just description', () => {
    const raw: RawStatus = {
      screen_name: '  weird\nhandle  ',
      publication_id: 'pub-8',
      url: 'https://bsky.app/x/8',
      avatar_url: 'https://cdn/avatar.jpg\n',
      text: 'body',
    };

    const item = mapStatusToFeedItem(raw);

    expect(item.title).toBe('weird handle');
    expect(item.content).toContain('src="https://cdn/avatar.jpg"');
    expect(item.content).not.toContain('\n');
  });

  it('rewrites Bluesky CDN avatar URLs to the thumbnail variant in the inline <img>', () => {
    const raw: RawStatus = {
      screen_name: 'x.fr',
      publication_id: 'pub-9',
      url: 'https://bsky.app/x/9',
      avatar_url:
        'https://cdn.bsky.app/img/avatar/plain/did:plc:abc/bafyreigh@jpeg',
      text: 'body',
    };

    const item = mapStatusToFeedItem(raw);

    expect(item.content).toContain(
      'src="https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:abc/bafyreigh@jpeg"',
    );
  });

  it('inlines the avatar in <content:encoded> at 48×48 to match the on-site Bluesky post card', () => {
    const raw: RawStatus = {
      screen_name: 'x.fr',
      publication_id: 'pub-10',
      url: 'https://bsky.app/x/10',
      avatar_url: 'https://cdn.example/a.jpg',
      text: 'body',
    };

    const item = mapStatusToFeedItem(raw);

    expect(item.content).toBe(
      '<img src="https://cdn.example/a.jpg" width="48" height="48" alt="" /> body',
    );
  });

  it('omits the leading <img> when no avatar URL is provided', () => {
    const raw: RawStatus = {
      screen_name: 'x.fr',
      publication_id: 'pub-11',
      url: 'https://bsky.app/x/11',
      text: 'body',
    };

    const item = mapStatusToFeedItem(raw);

    expect(item.content).toBe('body');
  });

  it('HTML-escapes the avatar URL in the inline <img> attribute', () => {
    const raw: RawStatus = {
      screen_name: 'x.fr',
      publication_id: 'pub-12',
      url: 'https://bsky.app/x/12',
      avatar_url: 'https://cdn.example/a.jpg?w=1&h=2',
      text: 'body',
    };

    const item = mapStatusToFeedItem(raw);

    expect(item.content).toContain('src="https://cdn.example/a.jpg?w=1&amp;h=2"');
  });
});

describe('shrinkBlueskyAvatar', () => {
  it('rewrites the avatar path to avatar_thumbnail on the Bluesky CDN', () => {
    expect(
      shrinkBlueskyAvatar(
        'https://cdn.bsky.app/img/avatar/plain/did:plc:abc/cid@jpeg',
      ),
    ).toBe('https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:abc/cid@jpeg');
  });

  it('leaves non-Bluesky URLs unchanged', () => {
    expect(shrinkBlueskyAvatar('https://example.com/img/avatar/foo.jpg')).toBe(
      'https://example.com/img/avatar/foo.jpg',
    );
  });

  it('leaves already-thumbnail URLs unchanged (idempotent)', () => {
    const thumb =
      'https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:abc/cid@jpeg';
    expect(shrinkBlueskyAvatar(thumb)).toBe(thumb);
  });

  it('leaves the empty string unchanged', () => {
    expect(shrinkBlueskyAvatar('')).toBe('');
  });
});

describe('linkifyForFeed', () => {
  it('returns plain text unchanged when no URLs or handles are present', () => {
    expect(linkifyForFeed('hello world')).toBe('hello world');
  });

  it('wraps bare https URLs in an anchor', () => {
    expect(linkifyForFeed('see https://example.org for more')).toBe(
      'see <a href="https://example.org">https://example.org</a> for more',
    );
  });

  it('wraps bare http URLs in an anchor', () => {
    expect(linkifyForFeed('http://example.org')).toBe(
      '<a href="http://example.org">http://example.org</a>',
    );
  });

  it('strips trailing sentence punctuation from the anchor target', () => {
    expect(linkifyForFeed('voir https://example.org.')).toBe(
      'voir <a href="https://example.org">https://example.org</a>.',
    );
  });

  it('wraps Bluesky handles in an anchor to bsky.app/profile', () => {
    expect(linkifyForFeed('via @franceculture.fr')).toBe(
      'via <a href="https://bsky.app/profile/franceculture.fr">@franceculture.fr</a>',
    );
  });

  it('handles multi-segment handles like @user.bsky.social', () => {
    expect(linkifyForFeed('@user.bsky.social hi')).toBe(
      '<a href="https://bsky.app/profile/user.bsky.social">@user.bsky.social</a> hi',
    );
  });

  it('linkifies both URLs and handles in the same string', () => {
    expect(linkifyForFeed('@lemonde.fr a publié https://lemonde.fr/article')).toBe(
      '<a href="https://bsky.app/profile/lemonde.fr">@lemonde.fr</a>' +
        ' a publié <a href="https://lemonde.fr/article">https://lemonde.fr/article</a>',
    );
  });

  it('HTML-escapes plain text segments', () => {
    expect(linkifyForFeed('a < b & "ok"')).toBe(
      'a &lt; b &amp; &quot;ok&quot;',
    );
  });

  it('preserves UTF-8 (accents, emoji) in plain segments', () => {
    expect(linkifyForFeed('café 🌷 @x.fr')).toBe(
      'café 🌷 <a href="https://bsky.app/profile/x.fr">@x.fr</a>',
    );
  });

  it('escapes ampersands in URL query strings', () => {
    expect(linkifyForFeed('https://example.org/p?a=1&b=2')).toBe(
      '<a href="https://example.org/p?a=1&amp;b=2">https://example.org/p?a=1&amp;b=2</a>',
    );
  });

  it('returns the empty string for empty input', () => {
    expect(linkifyForFeed('')).toBe('');
  });
});

describe('buildUpstreamUrl', () => {
  const API = 'https://api.example.org';

  it('asks for the day, and names no list for the French media', () => {
    const url = buildUpstreamUrl(API, '2026-11-14', 'presse-francaise');

    expect(url.pathname).toBe('/api/highlights');
    expect(url.searchParams.get('startDate')).toBe('2026-11-14');
    expect(url.searchParams.get('endDate')).toBe('2026-11-14');
    // The feed keeps the legacy reposts-and-media parameters of /feed.xml.
    expect(url.searchParams.get('distinctSources')).toBe('1');
    expect(url.searchParams.get('includeRetweets')).toBe('1');
    expect(url.searchParams.get('excludeMedia')).toBe('0');
    expect(url.searchParams.has('list')).toBe(false);
  });

  it('names the list by uid for the other feeds', () => {
    const lists = publishedFeedSources().map(({ list }) => list).filter((list) => !isDefaultList(list));
    expect(lists).toContain('medias-societaires-coop-medias');

    for (const list of lists) {
      expect(buildUpstreamUrl(API, '2026-11-14', list).searchParams.get('list'), list).toBe(uidForList(list));
    }
  });
});

// Most posts name no address in their text and attach the article as a link
// card instead. A feed reader shows the body and nothing else, so without the
// card the item is a paragraph with no way out.
describe('mapStatusToFeedItem — the article a post links only through its card', () => {
  it('appends the card as an anchor to the rendered content', () => {
    const item = mapStatusToFeedItem({
      screen_name: 'alternatives-economiques.fr',
      publication_id: 'at://did:plc:alter/app.bsky.feed.post/abc',
      url: 'https://bsky.app/profile/alternatives-economiques.fr/post/abc',
      text: 'L’enseigne Grand Frais affiche une croissance inédite.',
      date: '2026-12-28T07:31:00Z',
      link_url: 'https://www.altereco.media/izo',
      link_title: 'Magasins Grand Frais : les coûts cachés de la perfection en rayon',
    });

    expect(item.content).toContain('<a href="https://www.altereco.media/izo">');
    expect(item.content).toContain('Magasins Grand Frais');
  });

  it('keeps the item pointing at the post itself, not at the article', () => {
    const item = mapStatusToFeedItem({
      screen_name: 'alternatives-economiques.fr',
      url: 'https://bsky.app/profile/alternatives-economiques.fr/post/abc',
      text: 'Un titre',
      link_url: 'https://www.altereco.media/izo',
    });

    expect(item.link).toBe('https://bsky.app/profile/alternatives-economiques.fr/post/abc');
  });

  it('adds nothing to a post that carries no card', () => {
    const item = mapStatusToFeedItem({
      screen_name: 'humanite.fr',
      text: 'Un titre',
      url: 'https://bsky.app/x',
    });

    expect(item.content).toBe('Un titre');
  });
});
