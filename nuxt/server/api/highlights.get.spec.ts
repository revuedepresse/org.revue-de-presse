import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { uidForList } from '../../utils/publisher-lists';

declare const globalThis: any;

beforeEach(() => {
  vi.resetModules();
  globalThis.useRuntimeConfig = () => ({
    apiBaseUrl: 'https://api.example.test',
    apiClientSecret: 'shared-secret',
  });
  globalThis.getQuery = (event: any) => event.__query ?? {};
  globalThis.getCookie = (event: any, name: string) => event.__cookies?.[name];
  globalThis.createError = (e: any) => Object.assign(new Error(e.statusMessage ?? 'err'), e);
  globalThis.defineEventHandler = (handler: any) => handler;
});

afterEach(() => {
  delete globalThis.useRuntimeConfig;
  delete globalThis.$fetch;
  delete globalThis.getQuery;
  delete globalThis.getCookie;
  delete globalThis.createError;
  delete globalThis.defineEventHandler;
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


function makeHydraBody(items: any[]) {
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
    globalThis.$fetch = vi.fn(async () => makeHydraBody([]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'test-bearer'),
      refreshApiToken: vi.fn(async () => 'fresh-bearer'),
    }));
    const handler = (await import('./highlights.get')).default;
    const event = makeEvent({ startDate: '2025-05-01', endDate: '2025-05-01' });
    await handler(event as any);
    expect(event.__headers['cache-control']).toContain('max-age=2592000');
    expect(event.__headers['netlify-cdn-cache-control']).toContain('max-age=2592000');
  });

  it('holds today only briefly, because it is still being measured', async () => {
    globalThis.$fetch = vi.fn(async () => makeHydraBody([]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'test-bearer'),
      refreshApiToken: vi.fn(async () => 'fresh-bearer'),
    }));
    const handler = (await import('./highlights.get')).default;
    const today = new Date().toISOString().slice(0, 10);
    const event = makeEvent({ startDate: today, endDate: today });
    await handler(event as any);
    expect(event.__headers['cache-control']).toContain('max-age=900');
  });

  it('calls upstream with Bearer authorization', async () => {
    let observedHeaders: any = null;
    globalThis.$fetch = vi.fn(async (_url: string, opts: any) => {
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
    globalThis.$fetch = vi.fn(async (url: string) => {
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
    globalThis.$fetch = vi.fn(async (url: string) => {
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
    globalThis.$fetch = vi.fn(async (url: string) => {
      observedUrls.push(url);
      return makeHydraBody([]);
    });
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01' }));
    await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01', list: 'presse-francaise' }));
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
    globalThis.$fetch = vi.fn(async (url: string) => {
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
    globalThis.$fetch = vi.fn(async () => makeHydraBody([]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;

    await expect(
      handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01', ranking: 'bogus' })),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(globalThis.$fetch).not.toHaveBeenCalled();
  });

  it('rejects an unknown list with 400 without calling upstream', async () => {
    globalThis.$fetch = vi.fn(async () => makeHydraBody([]));
    vi.doMock('../utils/apiToken', () => ({
      getApiToken: vi.fn(async () => 'b'),
      refreshApiToken: vi.fn(async () => 'b'),
    }));

    const handler = (await import('./highlights.get')).default;

    await expect(
      handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01', list: '../etc' })),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(globalThis.$fetch).not.toHaveBeenCalled();
  });

  it('returns legacy shape so useHighlights is unchanged', async () => {
    globalThis.$fetch = vi.fn(async () => makeHydraBody([{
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
    const body: any = await handler(makeEvent({ startDate: '2026-05-01', endDate: '2026-05-01' }));

    expect(body.aggregates).toEqual([]);
    expect(body.statuses).toHaveLength(1);
    expect(body.statuses[0].screen_name).toBe('lemonde.fr');
    expect(body.statuses[0].publication_id).toBe('pub-1');
    expect(body.statuses[0].status.screen_name).toBe('lemonde.fr');
    expect(body.version).toMatch(/^v6\./);
  });

  it('retries once with refreshed token on 401', async () => {
    let call = 0;
    globalThis.$fetch = vi.fn(async () => {
      call++;
      if (call === 1) {
        const err: any = new Error('Unauthorized');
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
    globalThis.$fetch = vi.fn(async () => makeHydraBody([]));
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
    globalThis.$fetch = vi.fn(async (url: string) => {
      asked = new URL(url);
      return makeHydraBody([]);
    }) as unknown as typeof globalThis.$fetch;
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
    globalThis.$fetch = vi.fn(async () => makeHydraBody([{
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
    const body: any = await handler(makeEvent({ startDate: '2026-12-28', endDate: '2026-12-28' }));

    expect(body.statuses[0].link_url).toBe('https://www.altereco.media/izo');
    expect(body.statuses[0].link_title).toBe('Magasins Grand Frais : les coûts cachés de la perfection en rayon');
  });

  it('leaves the link fields out for a post that carries no card', async () => {
    globalThis.$fetch = vi.fn(async () => makeHydraBody([{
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
    const body: any = await handler(makeEvent({ startDate: '2026-12-28', endDate: '2026-12-28' }));

    expect(body.statuses[0].link_url).toBeNull();
    expect(body.statuses[0].link_title).toBeNull();
  });
});
