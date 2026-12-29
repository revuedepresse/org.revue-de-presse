import { describe, expect, it, vi, beforeEach } from 'vitest';
import { uidForList } from '@revue-de-presse/addresses/publisher-lists';
import { createRevueDePresseClient, UpstreamError } from '../src/revueDePresseClient.ts';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('createRevueDePresseClient', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('mints a token, then fetches highlights with bearer + filters', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({
        access_token: 'tok-1',
        expires_in: 3600,
        token_type: 'Bearer',
      }))
      .mockResolvedValueOnce(jsonResponse({
        '@type': 'hydra:Collection',
        'hydra:member': [
          { '@id': '/h/1', publicationId: 'p1', screenName: 'lemonde.fr',  url: 'https://x/1', text: 't1', date: '2026-05-21' },
          { '@id': '/h/2', publicationId: 'p2', screenName: 'mediapart.fr', url: 'https://x/2', text: 't2', date: '2026-05-21' },
        ],
      }));
    vi.stubGlobal('fetch', fetchMock);

    const client = createRevueDePresseClient({
      baseUrl: 'https://api.revue-de-presse.org',
      clientSecret: 'apisec',
    });
    const out = await client.fetchTop('2026-05-21');
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({
      screenName: 'lemonde.fr',
      publicationId: 'p1',
      url: 'https://x/1',
      text: 't1',
      date: '2026-05-21',
    });

    const tokenInit = fetchMock.mock.calls[0][1];
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/token');
    expect(tokenInit.method).toBe('POST');
    expect(tokenInit.headers.authorization).toMatch(/^Basic /);
    expect(Buffer.from(tokenInit.headers.authorization.slice(6), 'base64').toString())
      .toBe(':apisec');

    const highlightsUrl = new URL(String(fetchMock.mock.calls[1][0]));
    expect(highlightsUrl.pathname).toBe('/api/highlights');
    expect(highlightsUrl.searchParams.get('startDate')).toBe('2026-05-21');
    expect(highlightsUrl.searchParams.get('endDate')).toBe('2026-05-21');
    expect(highlightsUrl.searchParams.get('itemsPerPage')).toBe('3');
    expect(highlightsUrl.searchParams.get('distinctSources')).toBe('1');
    expect(highlightsUrl.searchParams.get('includeRetweets')).toBe('0');
    expect(highlightsUrl.searchParams.get('excludeMedia')).toBe('1');
    expect(fetchMock.mock.calls[1][1].headers.authorization).toBe('Bearer tok-1');
    expect(fetchMock.mock.calls[1][1].headers.accept).toBe('application/ld+json');
  });

  it('falls back to "member" key when "hydra:member" absent', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'tok', expires_in: 3600, token_type: 'Bearer' }))
      .mockResolvedValueOnce(jsonResponse({
        '@type': 'hydra:Collection',
        member: [
          { '@id': '/h/1', publicationId: 'p1', screenName: 'lemonde.fr', url: 'https://x/1', text: 't1', date: '2026-05-21' },
        ],
      }));
    vi.stubGlobal('fetch', fetchMock);
    const client = createRevueDePresseClient({ baseUrl: 'https://api', clientSecret: 'apisec' });
    expect((await client.fetchTop('2026-05-21')).length).toBe(1);
  });

  it('retries with a fresh token on 401', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'tok-1', expires_in: 3600, token_type: 'Bearer' }))
      .mockResolvedValueOnce(new Response('', { status: 401 }))
      .mockResolvedValueOnce(jsonResponse({ access_token: 'tok-2', expires_in: 3600, token_type: 'Bearer' }))
      .mockResolvedValueOnce(jsonResponse({ '@type': 'hydra:Collection', 'hydra:member': [] }));
    vi.stubGlobal('fetch', fetchMock);
    const client = createRevueDePresseClient({ baseUrl: 'https://api', clientSecret: 'apisec' });
    expect((await client.fetchTop('2026-05-21')).length).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('throws UpstreamError on non-2xx token mint', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 500 })));
    const client = createRevueDePresseClient({ baseUrl: 'https://api', clientSecret: 'apisec' });
    await expect(client.fetchTop('2026-05-21')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('throws UpstreamError on non-2xx highlights after a successful token', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'tok', expires_in: 3600, token_type: 'Bearer' }))
      .mockResolvedValueOnce(new Response('boom', { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    const client = createRevueDePresseClient({ baseUrl: 'https://api', clientSecret: 'apisec' });
    await expect(client.fetchTop('2026-05-21')).rejects.toBeInstanceOf(UpstreamError);
  });
});

describe('createRevueDePresseClient — which list, how many', () => {
  function stub() {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 't', expires_in: 3600, token_type: 'Bearer' }))
      .mockResolvedValueOnce(jsonResponse({ 'hydra:member': [] }));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  const client = () =>
    createRevueDePresseClient({ baseUrl: 'https://api.revue-de-presse.org', clientSecret: 's' });

  it('asks for the Coop-médias list by name', async () => {
    const fetchMock = stub();

    await client().fetchTop('2026-12-15', { list: 'coop-medias', limit: 3 });

    const url = new URL(fetchMock.mock.calls[1][0] as string);
    expect(url.searchParams.get('list')).toBe(uidForList('coop-medias'));
    expect(url.searchParams.get('list')).not.toBe('coop-medias');
  });

  it('leaves the list out for the French media, which the API ranks by default', async () => {
    const fetchMock = stub();

    await client().fetchTop('2026-12-15', { list: 'fr', limit: 3 });

    const url = new URL(fetchMock.mock.calls[1][0] as string);
    expect(url.searchParams.has('list')).toBe(false);
  });

  it('asks for exactly as many items as the video will show', async () => {
    const fetchMock = stub();

    await client().fetchTop('2026-12-15', { list: 'fr', limit: 3 });

    const url = new URL(fetchMock.mock.calls[1][0] as string);
    expect(url.searchParams.get('itemsPerPage')).toBe('3');
  });
});

describe('the ranking a video can show', () => {
  beforeEach(() => vi.restoreAllMocks());

  function upstreamWith(count: number): ReturnType<typeof vi.fn> {
    return vi.fn()
      .mockResolvedValueOnce(jsonResponse({
        access_token: 'tok-1',
        expires_in: 3600,
        token_type: 'Bearer',
      }))
      .mockResolvedValueOnce(jsonResponse({
        '@type': 'hydra:Collection',
        'hydra:member': Array.from({ length: count }, (_, i) => ({
          '@id': `/h/${i}`,
          publicationId: `p${i}`,
          screenName: `outlet-${i}.fr`,
          url: `https://x/${i}`,
          text: `t${i}`,
          date: '2026-12-18',
        })),
      }));
  }

  it('keeps no more posts than the run asked for', async () => {
    const fetchMock = upstreamWith(10);
    vi.stubGlobal('fetch', fetchMock);

    const client = createRevueDePresseClient({
      baseUrl: 'https://api.revue-de-presse.org',
      clientSecret: 'apisec',
    });
    const out = await client.fetchTop('2026-12-18', { limit: 3 });

    expect(out).toHaveLength(3);
    expect(out.map((h) => h.screenName)).toEqual(['outlet-0.fr', 'outlet-1.fr', 'outlet-2.fr']);
  });

  it('keeps the most relayed of them, in the order the ranking gave', async () => {
    vi.stubGlobal('fetch', upstreamWith(10));
    const client = createRevueDePresseClient({
      baseUrl: 'https://api.revue-de-presse.org',
      clientSecret: 'apisec',
    });
    expect((await client.fetchTop('2026-12-18', { limit: 1 }))[0].screenName).toBe('outlet-0.fr');
  });

  it('takes a thin day as it comes', async () => {
    vi.stubGlobal('fetch', upstreamWith(2));
    const client = createRevueDePresseClient({
      baseUrl: 'https://api.revue-de-presse.org',
      clientSecret: 'apisec',
    });
    expect(await client.fetchTop('2026-12-18', { limit: 10 })).toHaveLength(2);
  });
});

describe('the counts a day is ranked on', () => {
  beforeEach(() => vi.restoreAllMocks());

  function stub() {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 't', expires_in: 3600, token_type: 'Bearer' }))
      .mockResolvedValueOnce(jsonResponse({ 'hydra:member': [] }));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  const client = () =>
    createRevueDePresseClient({ baseUrl: 'https://api.revue-de-presse.org', clientSecret: 's' });

  it('names the ranking when one is asked for', async () => {
    const fetchMock = stub();

    await client().fetchTop('2026-12-15', { limit: 10, ranking: 'end-of-day' });

    const url = new URL(fetchMock.mock.calls[1][0] as string);
    expect(url.searchParams.get('ranking')).toBe('end-of-day');
  });

  it('names the default when none is asked for, rather than leaving it to the API', async () => {
    const fetchMock = stub();

    await client().fetchTop('2026-12-15', { limit: 3 });

    const url = new URL(fetchMock.mock.calls[1][0] as string);
    expect(url.searchParams.get('ranking')).toBe('end-of-day');
  });
});

describe('the platform a vetted-accounts call names', () => {
  beforeEach(() => vi.restoreAllMocks());

  const client = () =>
    createRevueDePresseClient({ baseUrl: 'https://api.revue-de-presse.org', clientSecret: 's' });

  const verdict = {
    publisherHandle: 'lemonde',
    username: 'lemonde_fr',
    official: true,
    evidenceUrl: 'https://x/1',
    reason: 'declared on its site',
  };

  function stub(second: Response, third?: Response) {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 't', expires_in: 3600, token_type: 'Bearer' }))
      .mockResolvedValueOnce(second);
    if (third) {
      fetchMock.mockResolvedValueOnce(jsonResponse({ access_token: 't2', expires_in: 3600, token_type: 'Bearer' }))
        .mockResolvedValueOnce(third);
    }
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('asks for the platform it was given', async () => {
    const fetchMock = stub(jsonResponse({ 'hydra:member': [] }));

    await client().fetchVettedAccounts('threads');

    const url = new URL(fetchMock.mock.calls[1][0] as string);
    expect(url.searchParams.get('platform')).toBe('threads');
  });

  it('asks for nothing when given no platform', async () => {
    const fetchMock = stub(jsonResponse({ 'hydra:member': [] }));

    await client().fetchVettedAccounts();

    expect(String(fetchMock.mock.calls[1][0])).toBe('https://api.revue-de-presse.org/api/vetted-accounts');
  });

  it('sends the platform on the batch it posts', async () => {
    const fetchMock = stub(jsonResponse({ recorded: 1 }));

    await client().recordAccountVerdicts('judge', [verdict], 'threads');

    const body = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(body.platform).toBe('threads');
  });

  it('posts no platform key when given none', async () => {
    const fetchMock = stub(jsonResponse({ recorded: 1 }));

    await client().recordAccountVerdicts('judge', [verdict]);

    expect(fetchMock.mock.calls[1][1].body).toBe(
      JSON.stringify({ judgedBy: 'judge', verdicts: [verdict] }),
    );
  });

  it('mints again once on 401 and keeps the platform', async () => {
    const fetchMock = stub(new Response('', { status: 401 }), jsonResponse({ 'hydra:member': [] }));

    await client().fetchVettedAccounts('threads');

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(new URL(fetchMock.mock.calls[1][0] as string).searchParams.get('platform')).toBe('threads');
    expect(new URL(fetchMock.mock.calls[3][0] as string).searchParams.get('platform')).toBe('threads');
  });

  it('sends an empty platform rather than dropping it, so the API can refuse it', async () => {
    const fetchMock = stub(jsonResponse({ 'hydra:member': [] }));

    await client().fetchVettedAccounts('' as never);

    expect(new URL(fetchMock.mock.calls[1][0] as string).searchParams.get('platform')).toBe('');
  });

  it('lets an unknown-platform refusal reach the caller, not an empty list', async () => {
    const fetchMock = stub(new Response('', { status: 400 }));

    const failure = await client().fetchVettedAccounts('tikctok' as never).catch((e: unknown) => e);

    expect(new URL(fetchMock.mock.calls[1][0] as string).searchParams.get('platform')).toBe('tikctok');
    expect(failure).toBeInstanceOf(UpstreamError);
    expect((failure as UpstreamError).statusCode).toBe(400);
  });
});
