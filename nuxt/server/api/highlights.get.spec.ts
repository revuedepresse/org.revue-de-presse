import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { uidForList } from '../../utils/publisher-lists';

import { handing, serverGlobals, type Handler, type StubEvent } from '../../test/nitro';

/** What the fixture states as a member of the collection. */
type HydraItem = Record<string, unknown>;

/** The body a handler answers with, read as the assertions read it. */
type AnsweredBody = { statuses?: Record<string, unknown>[]; version?: string };

const handingBody = async (handler: Handler, event: StubEvent): Promise<AnsweredBody> =>
  (await handing(handler, event)) as AnsweredBody;

beforeEach(() => {
  vi.resetModules();
  serverGlobals.useRuntimeConfig = () => ({
    apiBaseUrl: 'https://api.example.test',
    apiClientSecret: 'shared-secret',
  });
  serverGlobals.getQuery = (event: StubEvent) => event.__query ?? {};
  serverGlobals.getCookie = (event: StubEvent, name: string) => event.__cookies?.[name];
  serverGlobals.createError = (e: { statusCode?: number; statusMessage?: string }) => Object.assign(new Error(e.statusMessage ?? 'err'), e);
  serverGlobals.defineEventHandler = <T,>(handler: Handler<T>) => handler;
});

afterEach(() => {
  delete serverGlobals.useRuntimeConfig;
  delete serverGlobals.$fetch;
  delete serverGlobals.getQuery;
  delete serverGlobals.getCookie;
  delete serverGlobals.createError;
  delete serverGlobals.defineEventHandler;
});

function makeEvent(query: Record<string, string>, cookies: Record<string, string> = {}) {
  // A response object the handler can set headers on, as the server gives it.
  const headers: Record<string, string> = {};
  return {
    __query: query,
    __cookies: cookies,
    __headers: headers,
    node: {
      res: {
        getHeader: (name: string) => headers[name.toLowerCase()],
        setHeader: (name: string, value: string) => {
          headers[name.toLowerCase()] = String(value);
        },
        removeHeader: (name: string) => {
          delete headers[name.toLowerCase()];
        },
      },
    },
  };
}


function makeHydraBody(items: HydraItem[]) {
  return {
    '@context': '/api/contexts/Highlight',
    '@id': '/api/highlights',
    '@type': 'hydra:Collection',
    'hydra:totalItems': items.length,
    'hydra:member': items,
  };
}

describe('GET /api/highlights (Nitro proxy)', () => {
  it('lets the edge keep a settled day, so a crawler does not reach upstream twice', async () => {
    serverGlobals.$fetch = vi.fn(async () => makeHydraBody([{ screenName: 'a', text: 'hi' }]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'test-bearer'),
      refreshApiToken: vi.fn(async () => 'fresh-bearer'),
    }));
    const handler = (await import('./highlights.get')).default;
    const event = makeEvent({ startDate: '2025-05-01', endDate: '2025-05-01' });
    await handing(handler, event);
    expect(event.__headers['cache-control']).toContain('max-age=2592000');
    expect(event.__headers['netlify-cdn-cache-control']).toContain('max-age=2592000');
  });

  it('holds a settled day without posts only briefly, because it may be a fault', async () => {
    serverGlobals.$fetch = vi.fn(async () => makeHydraBody([]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'test-bearer'),
      refreshApiToken: vi.fn(async () => 'fresh-bearer'),
    }));
    const handler = (await import('./highlights.get')).default;
    const event = makeEvent({ startDate: '2025-05-01', endDate: '2025-05-01' });
    await handing(handler, event);
    expect(event.__headers['cache-control']).toContain('max-age=900');
    expect(event.__headers['netlify-cdn-cache-control']).toContain('max-age=900');
  });

  it('holds today only briefly, because it is still being measured', async () => {
    serverGlobals.$fetch = vi.fn(async () => makeHydraBody([]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'test-bearer'),
      refreshApiToken: vi.fn(async () => 'fresh-bearer'),
    }));
    const handler = (await import('./highlights.get')).default;
    const today = new Date().toISOString().slice(0, 10);
    const event = makeEvent({ startDate: today, endDate: today });
    await handing(handler, event);
    expect(event.__headers['cache-control']).toContain('max-age=900');
  });

  it('lets every edge location share a reading, so each does not reach upstream', async () => {
    serverGlobals.$fetch = vi.fn(async () => makeHydraBody([{ screenName: 'a', text: 'hi' }]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'test-bearer'),
      refreshApiToken: vi.fn(async () => 'fresh-bearer'),
    }));
    const handler = (await import('./highlights.get')).default;
    const today = new Date().toISOString().slice(0, 10);
    for (const day of ['2025-05-01', today]) {
      const event = makeEvent({ startDate: day, endDate: day });
      await handing(handler, event);
      expect(event.__headers['netlify-cdn-cache-control']).toMatch(/, durable$/);
      expect(event.__headers['cache-control']).not.toContain('durable');
    }
  });

  it('asks upstream once for the readers of the same minute, and again after it', async () => {
    vi.useFakeTimers();
    try {
      const upstream = vi.fn(async () => makeHydraBody([{ screenName: 'a', text: 'hi' }]));
      serverGlobals.$fetch = upstream;
      vi.doMock('../utils/apiToken', () => ({
        getApiToken: vi.fn(async () => 'test-bearer'),
        refreshApiToken: vi.fn(async () => 'fresh-bearer'),
      }));
      const handler = (await import('./highlights.get')).default;
      const read = (list?: string) =>
        handingBody(handler, makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01', ...(list ? { list } : {}) }));

      const [one, other] = await Promise.all([read(), read()]);
      expect(upstream).toHaveBeenCalledTimes(1);
      expect(other).toEqual(one);

      await read('coop-medias');
      expect(upstream).toHaveBeenCalledTimes(2);

      vi.advanceTimersByTime(60_001);
      await read();
      expect(upstream).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  describe('when the API is in trouble', () => {
    const query = { startDate: '2026-05-01', endDate: '2026-05-01' };
    const failing = (statusCode?: number) => Object.assign(new Error('trouble'), { statusCode });
    const load = async (upstream: ReturnType<typeof vi.fn>) => {
      serverGlobals.$fetch = upstream;
      vi.doMock('../utils/apiToken', () => ({
        getApiToken: vi.fn(async () => 'test-bearer'),
        refreshApiToken: vi.fn(async () => 'fresh-bearer'),
      }));
      return (await import('./highlights.get')).default;
    };

    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    it('waits three seconds at most, and asks once', async () => {
      const upstream = vi.fn(async () => makeHydraBody([]));
      await handing(await load(upstream), makeEvent(query));
      expect(upstream).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ timeout: 3000, retry: 0 }));
    });

    it.each([undefined, 429, 503])('gives the last reading, and asks once a minute (%s)', async (status) => {
      const upstream = vi.fn(async () => makeHydraBody([{ screenName: 'a', text: 'hi' }]));
      const handler = await load(upstream);
      const before = await handingBody(handler, makeEvent(query));

      upstream.mockRejectedValue(failing(status));
      vi.advanceTimersByTime(60_001);
      const event = makeEvent(query);
      expect(await handingBody(handler, event)).toEqual(before);
      expect(await handingBody(handler, makeEvent(query))).toEqual(before);
      expect(upstream).toHaveBeenCalledTimes(2);
      expect(event.__headers['cache-control']).toBe('public, max-age=60, s-maxage=60');
      expect(event.__headers['netlify-cdn-cache-control']).toContain('max-age=60,');
    });

    it('gives the new reading once the API is back', async () => {
      const upstream = vi.fn()
        .mockResolvedValueOnce(makeHydraBody([{ screenName: 'a', text: 'hi' }]))
        .mockRejectedValueOnce(failing(503))
        .mockResolvedValue(makeHydraBody([{ screenName: 'b', text: 'ho' }]));
      const handler = await load(upstream);
      await handing(handler, makeEvent(query));
      vi.advanceTimersByTime(60_001);
      await handing(handler, makeEvent(query));
      vi.advanceTimersByTime(60_001);
      const event = makeEvent(query);
      expect((await handingBody(handler, event)).statuses?.[0]?.screen_name).toBe('b');
      expect(event.__headers['cache-control']).toContain('max-age=2592000');
    });

    it('does not cover for a request the API refuses', async () => {
      const upstream = vi.fn(async () => makeHydraBody([{ screenName: 'a', text: 'hi' }]));
      const handler = await load(upstream);
      await handing(handler, makeEvent(query));
      upstream.mockRejectedValue(failing(400));
      vi.advanceTimersByTime(60_001);
      await expect(handing(handler, makeEvent(query))).rejects.toMatchObject({ statusCode: 502 });
    });
  });

  it('does not hold a failure', async () => {
    const upstream = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('Too many'), { statusCode: 429 }))
      .mockResolvedValue(makeHydraBody([{ screenName: 'a', text: 'hi' }]));
    serverGlobals.$fetch = upstream;
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'test-bearer'),
      refreshApiToken: vi.fn(async () => 'fresh-bearer'),
    }));
    const handler = (await import('./highlights.get')).default;
    const query = { startDate: '2026-05-01', endDate: '2026-05-01' };
    await expect(handing(handler, makeEvent(query))).rejects.toMatchObject({ statusCode: 502 });
    const body = await handingBody(handler, makeEvent(query));
    expect(body.statuses).toHaveLength(1);
  });

  it('calls upstream with Bearer authorization', async () => {
    let observedHeaders: Record<string, string> | null = null;
    serverGlobals.$fetch = vi.fn(async (_url: string, opts: { headers?: Record<string, string> }) => {
      observedHeaders = opts.headers;
      return makeHydraBody([]);
    });

    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'test-bearer'),
      refreshApiToken: vi.fn(async () => 'fresh-bearer'),
    }));

    const handler = (await import('./highlights.get')).default;
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01' }));

    expect(observedHeaders.authorization).toBe('Bearer test-bearer');
  });

  it('calls /api/highlights, not /api/twitter/highlights', async () => {
    let observedUrl = '';
    serverGlobals.$fetch = vi.fn(async (url: string) => {
      observedUrl = url;
      return makeHydraBody([]);
    });
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01' }));

    expect(observedUrl).toContain('/api/highlights?');
    expect(observedUrl).not.toContain('/api/twitter/highlights');
  });

  it('passes itemsPerPage=10 (not pageSize)', async () => {
    let observedUrl = '';
    serverGlobals.$fetch = vi.fn(async (url: string) => {
      observedUrl = url;
      return makeHydraBody([]);
    });
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01' }));

    expect(observedUrl).toContain('itemsPerPage=10');
    expect(observedUrl).not.toContain('pageSize=');
  });

  it('forwards list only for lists other than French media', async () => {
    const observedUrls: string[] = [];
    serverGlobals.$fetch = vi.fn(async (url: string) => {
      observedUrls.push(url);
      return makeHydraBody([]);
    });
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01' }));
    await handler(makeEvent({ startDate: '2026-05-02', endDate: '2026-05-02', list: 'presse-francaise' }));
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01', list: 'medias-societaires-coop-medias' }));
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01', list: 'presse-francaise-et-medias-societaires-coop-medias' }));

    expect(observedUrls[0]).not.toContain('list=');
    expect(observedUrls[1]).not.toContain('list=');
    expect(observedUrls[2]).toContain(`list=${uidForList('medias-societaires-coop-medias')}`);
    expect(observedUrls[3]).toContain(`list=${uidForList('fr-coop-medias')}`);
    expect(observedUrls[2]).not.toContain('list=coop-medias');
    expect(observedUrls[3]).not.toContain('list=fr-coop-medias');
  });


  it('forwards a known ranking, and nothing without one', async () => {
    const observedUrls: string[] = [];
    serverGlobals.$fetch = vi.fn(async (url: string) => {
      observedUrls.push(url);
      return makeHydraBody([]);
    });
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01' }));
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01', ranking: 'first-sighting' }));
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01', ranking: 'end-of-day' }));

    expect(observedUrls[0]).not.toContain('ranking=');
    expect(observedUrls[1]).toContain('ranking=first-sighting');
    expect(observedUrls[2]).toContain('ranking=end-of-day');
  });

  it('rejects an unknown ranking with 400 without calling upstream', async () => {
    serverGlobals.$fetch = vi.fn(async () => makeHydraBody([]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;

    await expect(
      handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01', ranking: 'bogus' })),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(serverGlobals.$fetch).not.toHaveBeenCalled();
  });

  it('rejects an unknown list with 400 without calling upstream', async () => {
    serverGlobals.$fetch = vi.fn(async () => makeHydraBody([]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;

    await expect(
      handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01', list: '../etc' })),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(serverGlobals.$fetch).not.toHaveBeenCalled();
  });

  it('returns legacy shape so useHighlights is unchanged', async () => {
    serverGlobals.$fetch = vi.fn(async () => makeHydraBody([{
      '@id': '/api/highlights/x',
      publicationId: 'pub-1',
      screenName: 'lemonde.fr',
      avatarUrl: 'https://cdn/a.jpg',
      text: 'hello',
      reposts: 1,
      likes: 2,
      replies: 0,
      date: '2026-05-01T10:00:00+02:00',
      url: 'https://bsky.app/p',
    }]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;
    const body = await handingBody(handler, makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01' }));

    expect(body.aggregates).toEqual([]);
    expect(body.statuses).toHaveLength(1);
    expect(body.statuses[0].screen_name).toBe('lemonde.fr');
    expect(body.statuses[0].publication_id).toBe('pub-1');
    expect(body.statuses[0].status.screen_name).toBe('lemonde.fr');
    expect(body).not.toHaveProperty('version');
  });

  it('names the version of the API that answered, as the API states it', async () => {
    serverGlobals.$fetch = vi.fn(async (_url: string, opts: { onResponse?: (context: { response: Response }) => void }) => {
      opts.onResponse?.({ response: new Response(null, { headers: { 'x-api-version': 'v12.3.4' } }) });
      return makeHydraBody([]);
    });
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;
    const body = await handingBody(handler, makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01' }));

    expect(body.version).toBe('v12.3.4');
  });

  it('retries once with refreshed token on 401', async () => {
    let call = 0;
    serverGlobals.$fetch = vi.fn(async () => {
      call++;
      if (call === 1) {
        const err = Object.assign(new Error('Unauthorized'), { statusCode: 401 });
        err.statusCode = 401;
        throw err;
      }
      return makeHydraBody([]);
    });
    const refresh = vi.fn(async () => 'fresh-bearer');
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'stale-bearer'),
      refreshApiToken: refresh,
    }));

    const handler = (await import('./highlights.get')).default;
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01' }));

    expect(call).toBe(2);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('throws 400 when startDate/endDate missing', async () => {
    serverGlobals.$fetch = vi.fn(async () => makeHydraBody([]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;

    await expect(handler(makeEvent({}))).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe('a client that has not reloaded yet', () => {
  const ask = async (list: string): Promise<URL> => {
    let asked: URL | undefined;
    serverGlobals.$fetch = vi.fn(async (url: string) => {
      asked = new URL(url);
      return makeHydraBody([]);
    }) as unknown as typeof serverGlobals.$fetch;
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01', list }));

    if (asked === undefined) throw new Error('the proxy asked the API nothing');

    return asked;
  };

  it('is still served when it asks by the name the list used to have', async () => {
    expect((await ask('fr-coop-medias')).searchParams.get('list')).toBe(
      uidForList('presse-francaise-et-medias-societaires-coop-medias'),
    );
  });

  it('is still refused when it asks for a list that never existed', async () => {
    await expect(ask('medias-belges')).rejects.toMatchObject({ statusCode: 400 });
  });

  it('carries the link card through, so a post that names no address still leads somewhere', async () => {
    serverGlobals.$fetch = vi.fn(async () => makeHydraBody([{
      '@id': '/api/highlights/x',
      publicationId: 'at://did:plc:alter/app.bsky.feed.post/abc',
      screenName: 'alternatives-economiques.fr',
      text: 'L\u2019enseigne Grand Frais affiche une croissance inédite.',
      reposts: 21,
      likes: 28,
      replies: 0,
      date: '2026-12-28T08:31:00+01:00',
      url: 'https://bsky.app/p',
      linkUrl: 'https://www.altereco.media/izo',
      linkTitle: 'Magasins Grand Frais : les coûts cachés de la perfection en rayon',
    }]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;
    const body = await handingBody(handler, makeEvent({ startDate: '2026-12-28', endDate: '2026-12-28' }));

    expect(body.statuses[0].link_url).toBe('https://www.altereco.media/izo');
    expect(body.statuses[0].link_title).toBe('Magasins Grand Frais : les coûts cachés de la perfection en rayon');
  });

  // The API serves what each post was captured with, the card maps it and the
  // page draws it — and between them this adapter named eleven fields and
  // dropped the twelfth, so the pictures never reached the page that knew how
  // to show them.
  it('carries the pictures a post was captured with', async () => {
    const shown = [
      {
        thumb: 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:a/bafk@jpeg',
        full: 'https://cdn.bsky.app/img/feed_fullsize/plain/did:plc:a/bafk@jpeg',
        alt: 'Une du journal',
        kind: 'picture',
        width: 1000,
        height: 666,
      },
    ];
    serverGlobals.$fetch = vi.fn(async () => makeHydraBody([{
      '@id': '/api/highlights/x',
      publicationId: 'at://did:plc:a/app.bsky.feed.post/abc',
      screenName: 'lecanardenchaine.fr',
      text: 'Une publication illustrée.',
      reposts: 3,
      likes: 9,
      replies: 0,
      date: '2026-12-28T12:29:00+01:00',
      url: 'https://bsky.app/p',
      illustrations: shown,
    }]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;
    const body = await handingBody(handler, makeEvent({ startDate: '2026-12-28', endDate: '2026-12-28' }));

    expect(body.statuses[0].illustrations).toEqual(shown);
  });

  it('says a post carries no picture rather than inventing one', async () => {
    serverGlobals.$fetch = vi.fn(async () => makeHydraBody([{
      '@id': '/api/highlights/x',
      publicationId: 'at://did:plc:a/app.bsky.feed.post/abc',
      screenName: 'humanite.fr',
      text: 'Une publication sans image.',
      reposts: 1,
      likes: 2,
      replies: 0,
      date: '2026-12-28T12:29:00+01:00',
      url: 'https://bsky.app/p',
    }]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;
    const body = await handingBody(handler, makeEvent({ startDate: '2026-12-28', endDate: '2026-12-28' }));

    expect(body.statuses[0].illustrations).toBeNull();
  });

  it('leaves the link fields out for a post that carries no card', async () => {
    serverGlobals.$fetch = vi.fn(async () => makeHydraBody([{
      '@id': '/api/highlights/x',
      publicationId: 'pub-1',
      screenName: 'humanite.fr',
      text: 'Un titre',
      reposts: 1,
      likes: 2,
      replies: 0,
      date: '2026-12-28T08:31:00+01:00',
      url: 'https://bsky.app/p',
    }]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;
    const body = await handingBody(handler, makeEvent({ startDate: '2026-12-28', endDate: '2026-12-28' }));

    expect(body.statuses[0].link_url).toBeNull();
    expect(body.statuses[0].link_title).toBeNull();
  });
});

describe('GET /api/highlights, asked for what is no span of days', () => {
  const answering = async (fetched: unknown) => {
    serverGlobals.$fetch = fetched;
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'fresh'),
    }));
    return (await import('./highlights.get')).default;
  };

  it.each([
    ['a word', 'hier', 'hier'],
    ['a day no calendar has', '2026-02-31', '2026-02-31'],
    ['a span turned round', '2026-05-02', '2026-05-01'],
    ['a decade', '2016-01-01', '2026-01-01'],
    ['more than a day', '2026-05-01&x=1', '2026-05-01'],
  ])('refuses %s before asking anyone', async (_name, startDate, endDate) => {
    const fetched = vi.fn(async () => makeHydraBody([]));
    const handler = await answering(fetched);
    await expect(handing(handler, makeEvent({ startDate, endDate }))).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(fetched).not.toHaveBeenCalled();
  });

  it('still answers for a month', async () => {
    const handler = await answering(vi.fn(async () => makeHydraBody([])));
    await expect(
      handing(handler, makeEvent({ startDate: '2026-05-01', endDate: '2026-05-31' })),
    ).resolves.toMatchObject({ statuses: [] });
  });

  it('says nothing of the address that failed, the second time either', async () => {
    const day = { startDate: '2026-05-01', endDate: '2026-05-01' };
    const down = Object.assign(new Error('[GET] "https://api.example.test/x": 503'), {
      statusCode: 503,
    });
    const refused = Object.assign(new Error('no'), { statusCode: 401 });
    for (const [fetched, statusCode] of [
      [vi.fn().mockRejectedValue(down), 503],
      [vi.fn().mockRejectedValueOnce(refused).mockRejectedValue(refused), 502],
    ] as const) {
      vi.resetModules();
      const handler = await answering(fetched);
      await expect(handing(handler, makeEvent(day))).rejects.toMatchObject({
        statusCode,
        statusMessage: expect.not.stringContaining('api.example.test'),
      });
    }
  });
});
