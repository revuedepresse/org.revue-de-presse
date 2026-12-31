import { describe, expect, it } from 'vitest';
import { TIKTOK } from '@revue-de-presse/social-shared/vetting';
import {
  sameAsUsernames,
  usernamesIn,
  type Evidence,
} from '@revue-de-presse/social-shared/vetting';
import { namesTheSameOutlet, proposeVerdict } from '@revue-de-presse/social-shared/vetting';
import { mentionFor, TIKTOK_ACCOUNTS } from '../src/tiktokMentions.ts';
import {
  gatherEvidence,
  guessedFromHandle,
  guessedUsername,
  pageNamesPublisher,
  type Fetcher,
} from '@revue-de-presse/social-shared/vetting';
import { accountsFromVetted, loadAccounts } from '@revue-de-presse/social-shared/vetting';

describe('reading a TikTok account off a publisher\u2019s own page', () => {
  it('finds a profile link wherever it sits in the markup', () => {
    expect(usernamesIn('<a href="https://www.tiktok.com/@wired">TikTok</a>', TIKTOK)).toEqual(['wired']);
  });

  it('reads a handle once however often the page repeats it', () => {
    const html = '<a href="https://tiktok.com/@npr"></a><a href="https://www.tiktok.com/@NPR"></a>';

    expect(usernamesIn(html, TIKTOK)).toEqual(['npr']);
  });

  it('ignores a link to something that is not a profile', () => {
    expect(usernamesIn('<a href="https://www.tiktok.com/legal/terms">terms</a>', TIKTOK)).toEqual([]);
  });

  it('marks a handle the page declares as the organisation\u2019s own', () => {
    const html = '{"@type":"Organization","sameAs":["https://www.tiktok.com/@cnn","https://x.com/cnn"]}';

    expect(sameAsUsernames(html, TIKTOK)).toEqual(['cnn']);
    expect(usernamesIn(html, TIKTOK)).toEqual(['cnn']);
  });

  it('does not treat a link elsewhere on the page as a sameAs claim', () => {
    expect(sameAsUsernames('<a href="https://www.tiktok.com/@someone">x</a>', TIKTOK)).toEqual([]);
  });

  it('asks oEmbed about a profile, not a video', () => {
    expect(TIKTOK.oembedUrlFor('npr')).toBe(
      'https://www.tiktok.com/oembed?url=https%3A%2F%2Fwww.tiktok.com%2F%40npr',
    );
  });

  it('guesses the handle an outlet would most likely hold', () => {
    expect(guessedUsername('npr.org')).toBe('npr');
    expect(guessedUsername('motherjones.com')).toBe('motherjones');
  });
});

describe('gathering the evidence a judgement is made from', () => {
  const tiktokEvidence = async (publisherHandle: string, web: Fetcher) =>
    (await gatherEvidence(publisherHandle, [TIKTOK], web)).get('tiktok') as Evidence;

  const page = (body: string) => new Response(body, { status: 200 });

  function fakeWeb(pages: Record<string, string>, resolving: readonly string[]): Fetcher {
    return async (url) => {
      if (url.startsWith('https://www.tiktok.com/oembed')) {
        const username = decodeURIComponent(url).split('@')[1] ?? '';
        return resolving.includes(username)
          ? page(JSON.stringify({ author_name: username }))
          : new Response('', { status: 400 });
      }
      const body = pages[url];
      return body === undefined ? new Response('', { status: 404 }) : page(body);
    };
  }

  it('records which page declared the account, and whether it was a sameAs claim', async () => {
    const evidence = await tiktokEvidence(
      'wired.com',
      fakeWeb(
        { 'https://wired.com/about': '{"sameAs":["https://www.tiktok.com/@wired"]}' },
        ['wired'],
      ),
    );

    expect(evidence.declarations).toEqual([
      { username: 'wired', declaredOn: 'https://wired.com/about', inSameAs: true },
    ]);
    expect(evidence.resolutions).toContainEqual({
      username: 'wired',
      exists: true,
      authorName: 'wired',
    });
    expect(evidence.pagesRead).toEqual(['https://wired.com/about']);
  });

  it('offers the guessed handle as a candidate when no page declares one', async () => {
    const evidence = await tiktokEvidence('npr.org', fakeWeb({ 'https://npr.org/': '<p/>' }, ['npr']));

    expect(evidence.declarations).toEqual([]);
    expect(evidence.resolutions).toEqual([{ username: 'npr', exists: true, authorName: 'npr' }]);
  });

  it('reports a handle that resolves to nothing rather than omitting it', async () => {
    const evidence = await tiktokEvidence('nosuch.org', fakeWeb({ 'https://nosuch.org/': '<p/>' }, []));

    expect(evidence.resolutions).toEqual([{ username: 'nosuch', exists: false }]);
  });

  it('notes the pages it could not read, so a thin bundle is not read as an absence', async () => {
    const evidence = await tiktokEvidence('blocked.org', fakeWeb({}, []));

    expect(evidence.pagesRead).toEqual([]);
    expect(evidence.pagesFailed).toHaveLength(4);
  });

  it('checks nothing for a publisher with no address, read or looked up', async () => {
    const evidence = await tiktokEvidence('nobody-knows-this.bsky.social', fakeWeb({}, []));

    expect(evidence.website).toBeNull();
    expect(evidence.pagesFailed).toEqual([]);
  });

  it('falls back to the address held for a publisher the handle cannot give one', async () => {
    const evidence = await tiktokEvidence(
      'telerama.bsky.social',
      fakeWeb({ 'https://telerama.fr/': '<title>Télérama</title>' }, []),
    );

    expect(evidence.website).toBe('telerama.fr');
    expect(evidence.websiteSource).toBe('mapping');
    expect(evidence.websiteNamesPublisher).toBe(true);
  });
});

describe('turning the API\u2019s answer into the accounts a caption may mention', () => {
  it('carries the handle, the evidence and the freshness across', () => {
    const accounts = accountsFromVetted([
      {
        publisherHandle: 'wired.com',
        username: 'wired',
        evidenceUrl: 'https://wired.com/about',
        reason: 'declared in sameAs',
        lastPostedOn: '2026-12-20',
        confirmedOn: '2026-12-28',
      },
    ]);

    expect(accounts['wired.com']).toEqual({
      username: 'wired',
      verified: true,
      evidence: 'https://wired.com/about',
      note: 'declared in sameAs',
      lastPostedOn: '2026-12-20',
      confirmedOn: '2026-12-28',
    });
  });

  it('keeps an account the API dated only by its confirmation', () => {
    const accounts = accountsFromVetted([
      {
        publisherHandle: 'npr.org',
        username: 'npr',
        evidenceUrl: 'https://npr.org/about',
        confirmedOn: '2026-12-28',
      },
    ]);

    expect(accounts['npr.org']?.confirmedOn).toBe('2026-12-28');
    expect(accounts['npr.org']?.lastPostedOn).toBeUndefined();
  });
});

describe('reaching the vetted accounts through the API', () => {
  it('prefers what the API serves over the committed map', async () => {
    const accounts = await loadAccounts(
      {
        fetchVettedAccounts: async () => [
          { publisherHandle: 'lemonde.fr', username: 'lemonde-elsewhere', evidenceUrl: 'https://lemonde.fr/', confirmedOn: '2026-12-28' },
        ],
      },
      TIKTOK_ACCOUNTS,
    );

    expect(accounts['lemonde.fr']?.username).toBe('lemonde-elsewhere');
  });

  it('keeps a person’s word that a publisher has no account, until a person says otherwise', async () => {
    const committed = {
      'labreche.bsky.social': { username: null, verified: false },
      'unsure.example': { username: 'unsure', verified: false },
    };
    const found = { username: 'labreche', evidenceUrl: 'https://labreche.example/', lastPostedOn: '2026-12-28' };
    const served = async (over: object = {}) =>
      loadAccounts(
        {
          fetchVettedAccounts: async () => [
            { publisherHandle: 'labreche.bsky.social', ...found, ...over },
            { publisherHandle: 'unsure.example', ...found },
          ],
        },
        committed,
      );

    expect((await served())['labreche.bsky.social']?.username).toBeNull();
    expect((await served())['unsure.example']?.username).toBe('labreche');
    expect((await served({ confirmedOn: '2026-12-28' }))['labreche.bsky.social']?.username).toBe('labreche');
  });

  it('falls back to the committed map when the API will not answer', async () => {
    const seen: unknown[] = [];
    const accounts = await loadAccounts(
      { fetchVettedAccounts: async () => { throw new Error('upstream down'); } },
      TIKTOK_ACCOUNTS,
      (error) => seen.push(error),
    );

    expect(seen).toHaveLength(1);
    expect(accounts['lemonde.fr']?.username).toBe('lemondefr');
  });

  it('uses the committed map alone when no client is given', async () => {
    expect(await loadAccounts(undefined, TIKTOK_ACCOUNTS)).toBe(TIKTOK_ACCOUNTS);
  });
});

describe('judging whether an account is the publisher\u2019s own', () => {
  const bundle = (over: Partial<Evidence> = {}): Evidence => ({
    publisherHandle: 'wired.com',
    website: 'wired.com',
    declarations: [],
    resolutions: [],
    pagesRead: ['https://wired.com/'],
    pagesFailed: [],
    ...over,
    backlinks: over.backlinks ?? [],
  });

  it('accepts an account the publisher declares and that exists', () => {
    const verdict = proposeVerdict(bundle({
      declarations: [{ username: 'wired', declaredOn: 'https://wired.com/', inSameAs: false }],
      resolutions: [{ username: 'wired', exists: true, authorName: 'WIRED' }],
    }), TIKTOK);

    expect(verdict).toMatchObject({ username: 'wired', official: true, needsJudgement: false });
    expect(verdict.evidenceUrl).toBe('https://wired.com/');
  });

  it('refuses a declared account that resolves to nothing', () => {
    const verdict = proposeVerdict(bundle({
      declarations: [{ username: 'wired', declaredOn: 'https://wired.com/', inSameAs: false }],
      resolutions: [{ username: 'wired', exists: false }],
    }), TIKTOK);

    expect(verdict.official).toBe(false);
    expect(verdict.username).toBeNull();
  });

  it('refuses a profile the publisher merely links, which answers to someone else', () => {
    const verdict = proposeVerdict(bundle({
      publisherHandle: 'disclose.ngo',
      website: 'disclose.ngo',
      declarations: [{ username: 'akakpo1992', declaredOn: 'https://disclose.ngo/', inSameAs: false }],
      resolutions: [{ username: 'akakpo1992', exists: true, authorName: 'bienvenido' }],
    }), TIKTOK);

    expect(verdict.official).toBe(false);
    expect(verdict.username).toBeNull();
    expect(verdict.reason).toContain('not claimed as its own');
  });

  it('accepts a merely linked profile that answers to the publisher\u2019s name', () => {
    const verdict = proposeVerdict(bundle({
      declarations: [{ username: 'wired', declaredOn: 'https://wired.com/', inSameAs: false }],
      resolutions: [{ username: 'wired', exists: true, authorName: 'WIRED.COM' }],
    }), TIKTOK);

    expect(verdict).toMatchObject({ username: 'wired', official: true });
  });

  it('leaves a qualified edition to a person when the plain name also exists', () => {
    const verdict = proposeVerdict(bundle({
      publisherHandle: 'france24.com',
      website: 'france24.com',
      declarations: [{ username: 'france24_en', declaredOn: 'https://france24.com/', inSameAs: true }],
      resolutions: [
        { username: 'france24_en', exists: true, authorName: 'FRANCE 24 English' },
        { username: 'france24', exists: true, authorName: 'FRANCE 24' },
      ],
    }), TIKTOK);

    expect(verdict.needsJudgement).toBe(true);
    expect(verdict.alternatives).toContain('france24');
  });

  it('refuses an existing account that the publisher never declared', () => {
    const verdict = proposeVerdict(bundle({
      resolutions: [{ username: 'wired', exists: true, authorName: 'WIRED' }],
    }), TIKTOK);

    expect(verdict.official).toBe(false);
    expect(verdict.reason).toContain('declares no account');
    expect(verdict.reason).toContain('unproven');
  });

  it('says when a handle exists but nobody has claimed it', () => {
    const verdict = proposeVerdict(bundle({
      publisherHandle: 'wsj.com',
      website: 'wsj.com',
      resolutions: [{ username: 'wsj', exists: true, authorName: 'user9670320074756' }],
    }), TIKTOK);

    expect(verdict.reason).toContain('unclaimed');
    expect(verdict.official).toBe(false);
  });

  it('separates a publisher that declared nothing from one it could not read', () => {
    expect(proposeVerdict(bundle({ pagesRead: [], pagesFailed: ['https://wired.com/'] }), TIKTOK).reason)
      .toBe('none of its pages could be read');
  });

  it('prefers the profile the publisher claims as its own over another it merely links', () => {
    const verdict = proposeVerdict(bundle({
      publisherHandle: 'vox.com',
      website: 'vox.com',
      declarations: [
        { username: 'vox', declaredOn: 'https://vox.com/', inSameAs: false },
        { username: 'voxdotcom', declaredOn: 'https://vox.com/', inSameAs: true },
      ],
      resolutions: [
        { username: 'vox', exists: true, authorName: 'Vox' },
        { username: 'voxdotcom', exists: true, authorName: 'Vox' },
      ],
    }), TIKTOK);

    expect(verdict.username).toBe('voxdotcom');
    expect(verdict.alternatives).toEqual(['vox']);
  });

  it('prefers the account that answers to the outlet\u2019s name', () => {
    const verdict = proposeVerdict(bundle({
      publisherHandle: 'sfchronicle.com',
      website: 'sfchronicle.com',
      declarations: [
        { username: 'ctinsider', declaredOn: 'https://sfchronicle.com/', inSameAs: false },
        { username: 'sfchronicle', declaredOn: 'https://sfchronicle.com/', inSameAs: false },
      ],
      resolutions: [
        { username: 'ctinsider', exists: true, authorName: 'CT Insider' },
        { username: 'sfchronicle', exists: true, authorName: 'San Francisco Chronicle' },
      ],
    }), TIKTOK);

    expect(verdict.username).toBe('sfchronicle');
  });

  it('asks for a judgement when two declared accounts are equally well evidenced', () => {
    const verdict = proposeVerdict(bundle({
      declarations: [
        { username: 'wiredone', declaredOn: 'https://wired.com/', inSameAs: true },
        { username: 'wiredtwo', declaredOn: 'https://wired.com/', inSameAs: true },
      ],
      resolutions: [
        { username: 'wiredone', exists: true, authorName: 'Something Else' },
        { username: 'wiredtwo', exists: true, authorName: 'Another Thing' },
      ],
    }), TIKTOK);

    expect(verdict.needsJudgement).toBe(true);
  });

  it('checks nothing for a publisher with no website', () => {
    const verdict = proposeVerdict(bundle({ website: null, pagesRead: [] }), TIKTOK);

    expect(verdict.official).toBe(false);
    expect(verdict.reason).toContain('no website of its own');
  });
});

describe('mentionFor — recency may be measured or merely confirmed', () => {
  const asOf = new Date('2026-12-28T12:00:00Z');
  const account = { username: 'outlet', verified: true, evidence: 'https://outlet.org/' };

  it('tags an account confirmed to exist recently, where activity is unmeasurable', () => {
    expect(mentionFor('outlet.org', { 'outlet.org': { ...account, confirmedOn: '2026-12-28' } }, asOf))
      .toBe('@outlet');
  });

  it('drops an account nobody has confirmed in a month', () => {
    expect(mentionFor('outlet.org', { 'outlet.org': { ...account, confirmedOn: '2026-10-01' } }, asOf))
      .toBeNull();
  });

  it('still refuses an account with neither a post nor a confirmation', () => {
    expect(mentionFor('outlet.org', { 'outlet.org': account }, asOf)).toBeNull();
  });
});

describe('an address looked up rather than read off the handle', () => {
  it('reads the publisher\u2019s name as the guess alongside the address', () => {
    expect(guessedFromHandle('artefr.bsky.social')).toBe('artefr');
    expect(guessedFromHandle('histoires-crepues.bsky.social')).toBe('histoirescrepues');
  });

  it('accepts a page that prints the publisher\u2019s name', () => {
    expect(pageNamesPublisher('<title>Télérama — toute la culture</title>', 'telerama.bsky.social')).toBe(true);
  });

  it('refuses a page that never names the publisher', () => {
    expect(pageNamesPublisher('<title>Another Paper</title>', 'telerama.bsky.social')).toBe(false);
  });

  it('refuses every account on an address that does not name the publisher', () => {
    const verdict = proposeVerdict({
      publisherHandle: 'telerama.bsky.social',
      website: 'somewhere-else.fr',
      websiteSource: 'mapping',
      websiteNamesPublisher: false,
      backlinks: [],
      declarations: [{ username: 'someone', declaredOn: 'https://somewhere-else.fr/', inSameAs: true }],
      resolutions: [{ username: 'someone', exists: true, authorName: 'Télérama' }],
      pagesRead: ['https://somewhere-else.fr/'],
      pagesFailed: [],
    }, TIKTOK);

    expect(verdict.official).toBe(false);
    expect(verdict.reason).toContain('does not name it');
  });
});

describe('an outlet written with accents or articles on a profile', () => {
  it('is still matched by the name its handle carries', () => {
    expect(namesTheSameOutlet('Alternatives Economiques', 'alternatives-economiques.fr')).toBe(true);
    expect(namesTheSameOutlet('lecanardenchaine', 'lecanardenchaine.fr')).toBe(true);
    expect(pageNamesPublisher('<a href="https://mob-media.info">', 'mob-media.info')).toBe(true);
  });
});
