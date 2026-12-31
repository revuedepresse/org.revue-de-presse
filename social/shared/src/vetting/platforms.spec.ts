import { describe, expect, it } from 'vitest';
import { DESCRIPTORS, THREADS, TIKTOK } from './platforms.ts';
import { sameAsUsernames, usernamesIn, type Evidence } from './evidence.ts';
import { profilesToRead } from './candidates.ts';
import { gatherEvidence, offerCandidate, probeProfileBacklink, type Fetcher } from './gather.ts';
import { proposeVerdict } from './judge.ts';

const page = (body: string) => new Response(body, { status: 200 });
const refused = () => new Response('', { status: 400 });

// Every page answers 404 unless given; every profile is refused by oEmbed
// unless named in `resolving`.
function fakeWeb(
  pages: Record<string, string>,
  resolving: readonly string[] = [],
): { fetch: Fetcher; asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    fetch: async (url) => {
      asked.push(url);
      if (url.includes('/oembed')) {
        const username = decodeURIComponent(url).split('@')[1] ?? '';
        return resolving.includes(username)
          ? page(JSON.stringify({ author_name: username, html: '<a>View on Threads</a>' }))
          : refused();
      }
      const body = pages[url];
      return body === undefined ? new Response('', { status: 404 }) : page(body);
    },
  };
}

async function threadsEvidence(
  publisherHandle: string,
  web: Fetcher,
  alsoProbe: readonly string[] = [],
): Promise<Evidence> {
  const evidence = await gatherEvidence(publisherHandle, [THREADS], web, alsoProbe);
  return evidence.get('threads') as Evidence;
}

describe('THREADS', () => {
  it('matches a threads.net profile link', () => {
    const html = '<a href="https://www.threads.net/@propublica">Threads</a>';

    expect(usernamesIn(html, THREADS)).toEqual(['propublica']);
  });

  it('matches a threads.com profile link', () => {
    const html = '<a href="https://www.threads.com/@ProPublica">Threads</a>';

    expect(usernamesIn(html, THREADS)).toEqual(['propublica']);
  });

  it('reads a sameAs claim on either domain', () => {
    const html = '{"sameAs":["https://threads.net/@propublica","https://x.com/propublica"]}';

    expect(sameAsUsernames(html, THREADS)).toEqual(['propublica']);
  });

  it('takes no account from a hostname that only ends in threads', () => {
    const html = '<a href="https://mythreads.com/@someone"></a><a href="https://my-threads.net/@other"></a>';

    expect(usernamesIn(html, THREADS)).toEqual([]);
  });

  it('takes no account from a link to a single post', () => {
    const html = '<a href="https://www.threads.net/@somebody/post/C8abc">quoted</a>';

    expect(usernamesIn(html, THREADS)).toEqual([]);
  });

  it('asks the Threads oEmbed endpoint about a profile', () => {
    expect(THREADS.oembedUrlFor('npr')).toBe(
      'https://graph.threads.net/v1.0/oembed?url=https%3A%2F%2Fwww.threads.com%2F%40npr',
    );
  });

  it('reads a resolution as existence only, with no author name', () => {
    const body = {
      type: 'rich',
      version: '1.0',
      html: '<a href="https://www.threads.com/@npr">View on Threads</a>',
      provider_name: 'Threads',
      provider_url: 'https://www.threads.com/',
      width: 658,
      author_name: 'never sent, and not to be trusted if it were',
    };

    expect(THREADS.readResolution(body)).toEqual({ exists: true });
    expect(THREADS.resolutionProvesAbsence).toBe(false);
    expect(THREADS.corroboratesByName).toBe(false);
  });

  it('sits beside TikTok, which is vetted first', () => {
    expect(DESCRIPTORS).toEqual([TIKTOK, THREADS]);
  });
});

describe('the Threads judge', () => {
  it('vets a declared account whose profile oEmbed refuses', async () => {
    const web = fakeWeb({
      'https://propublica.org/': '{"sameAs":["https://www.threads.net/@propublica"]}',
    });

    const evidence = await threadsEvidence('propublica.org', web.fetch);

    expect(evidence.resolutions).toContainEqual({ username: 'propublica', exists: false });
    expect(proposeVerdict(evidence, THREADS)).toMatchObject({
      username: 'propublica',
      official: true,
      needsJudgement: false,
      evidenceUrl: 'https://propublica.org/',
    });
  });

  it('holds an account the publisher only links, until its profile declares the publisher', async () => {
    const pages = {
      'https://propublica.org/about': '<a href="https://threads.net/@propublica">Threads</a>',
    };
    const evidence = await threadsEvidence('propublica.org', fakeWeb(pages).fetch);

    const linked = proposeVerdict(evidence, THREADS);
    expect(linked).toMatchObject({ username: 'propublica', needsJudgement: true });
    expect(profilesToRead(linked, evidence)).toEqual(['propublica']);

    const profile = fakeWeb({
      'https://www.threads.com/@propublica': '<meta content="https://www.propublica.org/">',
    });
    await probeProfileBacklink(evidence, 'propublica', THREADS, profile.fetch);
    const answered = proposeVerdict(evidence, THREADS);

    expect(answered).toMatchObject({ username: 'propublica', official: true, needsJudgement: false });
    expect(profilesToRead(answered, evidence)).toEqual([]);
  });

  it('reads the profile of each account it hesitates between', async () => {
    const web = fakeWeb({
      'https://wired.com/': '<a href="https://threads.net/@wired"></a><a href="https://threads.net/@wiredgear"></a>',
    });
    const evidence = await threadsEvidence('wired.com', web.fetch);

    expect(profilesToRead(proposeVerdict(evidence, THREADS), evidence)).toEqual(['wired', 'wiredgear']);
  });

  it('reads the profiles a publisher that links none would plausibly have', async () => {
    const evidence = await threadsEvidence(
      'lemonde.fr',
      fakeWeb({ 'https://lemonde.fr/': '<title>Le Monde</title>' }).fetch,
    );

    expect(profilesToRead(proposeVerdict(evidence, THREADS), evidence)).toEqual([
      'lemonde',
      'lemondefr',
      'lemonde_fr',
    ]);
  });

  it('concludes nothing for an outlet that declares no account', async () => {
    const web = fakeWeb({ 'https://lemonde.fr/': '<title>Le Monde</title>' });

    const verdict = proposeVerdict(await threadsEvidence('lemonde.fr', web.fetch), THREADS);

    expect(verdict).toMatchObject({ official: false, username: null, needsJudgement: false });
    expect(verdict.reason).toBe('declares no account');
  });

  it('withholds a verdict where two accounts are declared', async () => {
    const web = fakeWeb(
      {
        'https://wired.com/':
          '<a href="https://threads.net/@wired"></a><a href="https://threads.com/@wiredgear"></a>',
      },
      ['wired'],
    );

    const verdict = proposeVerdict(await threadsEvidence('wired.com', web.fetch), THREADS);

    expect(verdict.needsJudgement).toBe(true);
    expect([verdict.username, ...verdict.alternatives].sort()).toEqual(['wired', 'wiredgear']);
  });

  it('prefers the one account claimed in sameAs over another merely linked', async () => {
    const web = fakeWeb({
      'https://wired.com/':
        '{"sameAs":["https://threads.net/@wired"]}<a href="https://threads.net/@someone"></a>',
    });

    const verdict = proposeVerdict(await threadsEvidence('wired.com', web.fetch), THREADS);

    expect(verdict).toMatchObject({ username: 'wired', needsJudgement: false });
  });

  it('offers the vetted TikTok username as a candidate', async () => {
    const web = fakeWeb({ 'https://lemonde.fr/': '<title>Le Monde</title>' }, ['lemondefr']);

    const evidence = await threadsEvidence('lemonde.fr', web.fetch, ['lemondefr']);

    expect(evidence.resolutions).toContainEqual({ username: 'lemondefr', exists: true });
    expect(proposeVerdict(evidence, THREADS)).toMatchObject({ official: false, username: null });
  });

  it('takes a candidate learnt after the crawl without reading any page again', async () => {
    const web = fakeWeb({ 'https://lemonde.fr/': '<title>Le Monde</title>' }, ['lemondefr']);
    const evidence = await threadsEvidence('lemonde.fr', web.fetch);
    web.asked.length = 0;

    await offerCandidate(evidence, 'lemondefr', THREADS, web.fetch);
    await offerCandidate(evidence, 'lemondefr', THREADS, web.fetch);

    expect(web.asked).toEqual([THREADS.oembedUrlFor('lemondefr')]);
    expect(evidence.resolutions).toContainEqual({ username: 'lemondefr', exists: true });
  });
});

describe('gatherEvidence', () => {
  it('reads each page once and answers for every descriptor', async () => {
    const web = fakeWeb({
      'https://wired.com/':
        '<a href="https://tiktok.com/@wired"></a><a href="https://threads.net/@wiredmag"></a>',
    });

    const evidence = await gatherEvidence('wired.com', [TIKTOK, THREADS], web.fetch);

    expect(web.asked.filter((url) => !url.includes('/oembed'))).toEqual([
      'https://wired.com/',
      'https://wired.com/about',
      'https://wired.com/about-us',
      'https://wired.com/contact',
    ]);
    expect(evidence.get('tiktok')?.declarations.map((d) => d.username)).toEqual(['wired']);
    expect(evidence.get('threads')?.declarations.map((d) => d.username)).toEqual(['wiredmag']);
    expect(evidence.get('threads')?.pagesRead).toEqual(['https://wired.com/']);
    expect(evidence.get('threads')?.pagesFailed).toHaveLength(3);
  });
});
