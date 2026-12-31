import { describe, expect, it } from 'vitest';

import { cheerioHtmlReader } from './cheerioHtmlReader.ts';
import { customHtmlReader } from './customHtmlReader.ts';
import { pageDeclaresWebsite, pageNamesPublisher, sameAsUsernames, usernamesIn } from './evidence.ts';
import { gatherEvidence, probeProfileBacklink, type Fetcher } from './gather.ts';
import { defaultHtmlReader, htmlReaderFor } from './htmlReaders.ts';
import type { HtmlReader } from './htmlReader.ts';
import { THREADS, TIKTOK, type PlatformDescriptor } from './platforms.ts';
import type { Evidence } from './evidence.ts';

const READERS: Record<string, HtmlReader> = { custom: customHtmlReader, cheerio: cheerioHtmlReader };

// Parity fixtures run against both readers; normalization differences are
// pinned separately below.
function expectBoth(
  read: (reader: HtmlReader) => unknown,
  expected: unknown,
): void {
  for (const [name, reader] of Object.entries(READERS)) {
    expect(read(reader), name).toEqual(expected);
  }
}

describe('the reader composition root', () => {
  it('defaults to the custom reader', async () => {
    expect(defaultHtmlReader).toBe(customHtmlReader);
    expect(await htmlReaderFor()).toBe(customHtmlReader);
    expect(await htmlReaderFor('custom')).toBe(customHtmlReader);
  });

  it('selects the cheerio reader', async () => {
    expect(await htmlReaderFor('cheerio')).toBe(cheerioHtmlReader);
  });
});

describe('usernamesIn', () => {
  const cases: [string, string, PlatformDescriptor, string[]][] = [
    ['a threads.net profile link', '<a href="https://www.threads.net/@propublica">Threads</a>', THREADS, ['propublica']],
    ['a threads.com profile link, lowercased', '<a href="https://www.threads.com/@ProPublica">Threads</a>', THREADS, ['propublica']],
    ['a hostname that only ends in threads', '<a href="https://mythreads.com/@someone"></a><a href="https://my-threads.net/@other"></a>', THREADS, []],
    ['a link to a single post', '<a href="https://www.threads.net/@somebody/post/C8abc">quoted</a>', THREADS, []],
    ['a trailing dot stripped', '<a href="https://www.threads.net/@propublica.">x</a>', THREADS, ['propublica']],
    ['a handle read once however often repeated', '<a href="https://tiktok.com/@npr"></a><a href="https://www.tiktok.com/@NPR"></a>', TIKTOK, ['npr']],
    ['a link that is not a profile', '<a href="https://www.tiktok.com/legal/terms">terms</a>', TIKTOK, []],
    ['a profile link inside bare JSON text', '{"@type":"Organization","sameAs":["https://www.tiktok.com/@cnn","https://x.com/cnn"]}', TIKTOK, ['cnn']],
    ['a profile link inside a comment', '<!-- threads.net/@commented -->', THREADS, ['commented']],
    ['a profile link in plain text', 'follow us on threads.net/@wired today', THREADS, ['wired']],
  ];

  it.each(cases)('%s', (_name, html, descriptor, expected) => {
    expectBoth((reader) => reader.usernamesIn(html, descriptor), expected);
    expect(usernamesIn(html, descriptor)).toEqual(expected);
  });
});

describe('sameAsUsernames', () => {
  const cases: [string, string, PlatformDescriptor, string[]][] = [
    ['a sameAs claim in bare JSON', '{"sameAs":["https://threads.net/@propublica","https://x.com/propublica"]}', THREADS, ['propublica']],
    ['a sameAs claim in a JSON-LD script', '<script type="application/ld+json">{"sameAs":["https://www.tiktok.com/@cnn","https://x.com/cnn"]}</script>', TIKTOK, ['cnn']],
    ['a malformed JSON block, still read', '<script type="application/ld+json">{"sameAs":["https://threads.net/@propublica",]}</script>', THREADS, ['propublica']],
    ['a link elsewhere on the page', '<a href="https://www.tiktok.com/@someone">x</a>', TIKTOK, []],
    ['a sameAs claim in plain text', 'prefix "sameAs": ["https://threads.net/@wired"] suffix', THREADS, ['wired']],
  ];

  it.each(cases)('%s', (_name, html, descriptor, expected) => {
    expectBoth((reader) => reader.sameAsUsernames(html, descriptor), expected);
    expect(sameAsUsernames(html, descriptor)).toEqual(expected);
  });
});

describe('pageDeclaresWebsite', () => {
  const cases: [string, string, string, boolean][] = [
    ['the address printed on a profile', '<a href="https://www.mediapart.fr/">site</a>', 'mediapart.fr', true],
    ['a longer host that merely ends with the address', '<a href="https://not-mediapart.fr/">x</a>', 'mediapart.fr', false],
    ['a host that merely begins with the address', '<a href="https://mediapart.fr.example.com/">x</a>', 'mediapart.fr', false],
    ['the address in plain text', '<p>Visit mediapart.fr today</p>', 'mediapart.fr', true],
    ['the address in a comment', '<!-- mediapart.fr -->', 'mediapart.fr', true],
    ['too short a domain to match', '<p>a.b</p>', 'a.b', false],
    ['the address with a path and scheme', '<a href="https://www.mediapart.fr/journal">x</a>', 'https://www.mediapart.fr/journal', true],
  ];

  it.each(cases)('%s', (_name, html, website, expected) => {
    expectBoth((reader) => reader.pageDeclaresWebsite(html, website), expected);
    expect(pageDeclaresWebsite(html, website)).toBe(expected);
  });
});

describe('pageNamesPublisher', () => {
  const cases: [string, string, string, boolean][] = [
    ['the publisher named in a title', '<title>Télérama — toute la culture</title>', 'telerama.bsky.social', true],
    ['a page that never names the publisher', '<title>Another Paper</title>', 'telerama.bsky.social', false],
    ['the name inside a raw markup attribute', '<a href="https://mob-media.info">', 'mob-media.info', true],
    ['the publisher named in a heading', '<html><body><h1>San Francisco Chronicle</h1></body></html>', 'sfchronicle.com', true],
    ['a bot challenge served with 200', '<html><head><title>Client Challenge</title></head><body><script>verify()</script></body></html>', 'sfchronicle.com', false],
    ['too short a name to match', '<p>ab</p>', 'ab.fr', false],
  ];

  it.each(cases)('%s', (_name, html, handle, expected) => {
    expectBoth((reader) => reader.pageNamesPublisher(html, handle), expected);
    expect(pageNamesPublisher(html, handle)).toBe(expected);
  });
});

describe('documented cheerio normalization differences', () => {
  it('decodes entities in addresses, names, and JSON attributes', () => {
    const address = '<a href="https://mediapart&#46;fr/">x</a>';
    expect(customHtmlReader.pageDeclaresWebsite(address, 'mediapart.fr')).toBe(false);
    expect(cheerioHtmlReader.pageDeclaresWebsite(address, 'mediapart.fr')).toBe(true);

    const name = '<p>San&nbsp;Francisco&nbsp;Chronicle</p>';
    expect(customHtmlReader.pageNamesPublisher(name, 'sfchronicle.com')).toBe(false);
    expect(cheerioHtmlReader.pageNamesPublisher(name, 'sfchronicle.com')).toBe(true);

    const sameAs = '<a data-j="{&quot;sameAs&quot;:[&quot;https://threads.net/@propublica&quot;]}">x</a>';
    expect(customHtmlReader.sameAsUsernames(sameAs, THREADS)).toEqual([]);
    expect(cheerioHtmlReader.sameAsUsernames(sameAs, THREADS)).toEqual(['propublica']);
  });

  it('does not match tag or attribute names', () => {
    const html = '<mob-media></mob-media>';
    expect(customHtmlReader.pageNamesPublisher(html, 'mob-media.info')).toBe(true);
    expect(cheerioHtmlReader.pageNamesPublisher(html, 'mob-media.info')).toBe(false);
  });

  it('joins text across element boundaries', () => {
    const html = '<b>San</b><b>Francisco Chronicle</b>';
    expect(customHtmlReader.pageNamesPublisher(html, 'sfchronicle.com')).toBe(false);
    expect(cheerioHtmlReader.pageNamesPublisher(html, 'sfchronicle.com')).toBe(true);
  });
});

describe('gathering evidence through either reader', () => {
  const pages: Record<string, string> = {
    'https://propublica.org/': '{"sameAs":["https://www.threads.net/@propublica"]}',
    'https://propublica.org/about': '<a href="https://threads.net/@propublica">Threads</a>',
  };
  const web: Fetcher = async (url) => {
    if (url.includes('/oembed')) return new Response('{}', { status: 400 });
    const body = pages[url];
    return body === undefined ? new Response('', { status: 404 }) : new Response(body, { status: 200 });
  };

  it('gathers byte-for-byte the same evidence', async () => {
    const custom = await gatherEvidence('propublica.org', [THREADS], web, [], customHtmlReader);
    const cheerio = await gatherEvidence('propublica.org', [THREADS], web, [], cheerioHtmlReader);

    expect(cheerio.get('threads')).toEqual(custom.get('threads'));
    expect(custom.get('threads')?.declarations).toEqual([
      { username: 'propublica', declaredOn: 'https://propublica.org/', inSameAs: true },
    ]);
  });

  it('defaults to the custom reader', async () => {
    const implicit = await gatherEvidence('propublica.org', [THREADS], web);
    const explicit = await gatherEvidence('propublica.org', [THREADS], web, [], customHtmlReader);

    expect(implicit.get('threads')).toEqual(explicit.get('threads'));
  });

  it('probes a profile backlink the same through either reader', async () => {
    const profile: Fetcher = async () =>
      new Response('<a href="https://www.mediapart.fr/">Mediapart</a>', { status: 200 });
    const bare = (): Evidence => ({
      publisherHandle: 'mediapart.fr',
      website: 'mediapart.fr',
      declarations: [],
      resolutions: [],
      pagesRead: [],
      pagesFailed: [],
      backlinks: [],
    });
    const custom = bare();
    const cheerio = bare();

    await probeProfileBacklink(custom, 'mediapart', THREADS, profile, customHtmlReader);
    await probeProfileBacklink(cheerio, 'mediapart', THREADS, profile, cheerioHtmlReader);

    expect(cheerio.backlinks).toEqual(custom.backlinks);
    expect(custom.backlinks).toEqual([
      { username: 'mediapart', declaresWebsite: true, profileUrl: 'https://www.threads.com/@mediapart' },
    ]);
  });
});
