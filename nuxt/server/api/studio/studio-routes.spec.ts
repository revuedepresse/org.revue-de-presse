import { createHmac } from 'node:crypto';
import { createApp, createRouter, toWebHandler } from 'h3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serverGlobals } from '../../../test/nitro';
import { __resetApiTokenForTesting } from '../../utils/apiToken';
import { accountFrom } from '../../utils/blueskyIdentity';
import { mayBeAsked } from '../../utils/studio-paths';
import path from './[...path]';
import blueskyBack from './bluesky/callback.get';
import blueskyStart from './bluesky/start.post';
import sessionClose from './session.delete';
import tiktokBack from './tiktok/callback.get';
import tiktokStart from './tiktok/start.post';

const identity = vi.hoisted(() => ({ startSignIn: vi.fn(), finishSignIn: vi.fn() }));
vi.mock('../../utils/blueskyIdentity', async (original) => ({ ...(await original<object>()), ...identity }));

const SITE = 'https://site.example';
const OURS = { 'sec-fetch-site': 'same-origin' };
const ID = '019b0000-0000-7000-8000-000000000001';

type Said = { status: number; body?: unknown };
let studioSiteKey: string;
let api: ReturnType<typeof vi.fn<(url: string, options: Record<string, any>) => Said | Promise<Said>>>;

const ask = (() => {
  const router = createRouter()
    .post('/api/studio/bluesky/start', blueskyStart)
    .get('/api/studio/bluesky/callback', blueskyBack)
    .post('/api/studio/tiktok/start', tiktokStart)
    .get('/api/studio/tiktok/callback', tiktokBack)
    .delete('/api/studio/session', sessionClose)
    .use('/api/studio/**:path', path);
  const handle = toWebHandler(createApp().use(router));

  return (method: string, address: string, { cookie = '', body, headers = OURS }: { cookie?: string; body?: unknown; headers?: Record<string, string> } = {}) =>
    handle(new Request(`${SITE}/api/studio/${address}`, {
      method,
      headers: { ...headers, cookie, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }));
})();

const cookiesOf = (answer: Response): string[] => answer.headers.getSetCookie();
const sent = (answer: Response): string => cookiesOf(answer).map((cookie) => cookie.split(';')[0]).join('; ');
const problemOf = (answer: Response) => new URL(answer.headers.get('location') ?? '', SITE).searchParams.get('problem');

beforeEach(() => {
  studioSiteKey = 'site-key';
  api = vi.fn(() => ({ status: 200, body: { ok: true } }));
  serverGlobals.useRuntimeConfig = () => ({
    apiBaseUrl: 'https://api.example', apiClientSecret: 'secret', tiktokClientKey: 'key', studioSiteKey, studioPath: 'door', public: { siteOrigin: SITE },
  });
  serverGlobals.$fetch = Object.assign(
    vi.fn(async () => ({ access_token: 'bearer', token_type: 'Bearer', expires_in: 900 })),
    { raw: async (url: string, options: Record<string, unknown>) => {
      const { status, body } = await api(url, options);
      return { status, _data: body };
    } },
  );
  identity.startSignIn.mockResolvedValue({ url: 'https://bsky.social/oauth', kept: { key: 'state-1', value: { verifier: 'v' } } });
  identity.finishSignIn.mockResolvedValue({ did: 'did:plc:me', handle: 'me.example' });
});
afterEach(() => {
  __resetApiTokenForTesting();
  vi.clearAllMocks();
  vi.useRealTimers();
  delete serverGlobals.useRuntimeConfig;
  delete serverGlobals.$fetch;
});

describe('what another site can make a browser do', () => {
  it.each([['POST', 'publications'], ['DELETE', 'session'], ['POST', 'bluesky/start'], ['POST', 'tiktok/start'], ['DELETE', 'tiktok/connection']])(
    'is never to %s %s', async (method, address) => {
      const answer = await ask(method, address, { cookie: 'studio_session=t', headers: { 'sec-fetch-site': 'cross-site' } });

      expect(answer.status).toBe(403);
      expect(api).not.toHaveBeenCalled();
    },
  );
});

describe('the way to the API', () => {
  it('opens the paths of the page and no other', () => {
    expect(mayBeAsked('GET', `renders/${ID}`)).toBe(true);
    for (const [method, address] of [
      ['POST', 'sessions'], ['POST', 'tiktok/connection'], ['POST', 'jobs/claim'], ['GET', 'media/a.mp4'],
      ['GET', 'renders/../sessions'], ['GET', 'account/'], ['PUT', 'account'], ['GET', `renders/${ID}/../x`],
    ] as const) expect(mayBeAsked(method, address), `${method} ${address}`).toBe(false);
  });

  it('answers 404 for the rest, without asking', async () => {
    expect((await ask('POST', 'sessions', { cookie: 'studio_session=t', body: { did: 'did:plc:other' } })).status).toBe(404);
    expect(api).not.toHaveBeenCalled();
  });

  it('carries the session in a header, and the body as it came', async () => {
    await ask('POST', 'publications', { cookie: 'studio_session=mine', body: { renderId: ID } });

    expect(api.mock.calls[0]).toMatchObject([
      'https://api.example/api/studio/publications',
      { method: 'POST', body: { renderId: ID }, headers: { authorization: 'Bearer bearer', 'x-studio-session': 'mine' }, retry: 0 },
    ]);
  });

  it('says 401 without a session, and forgets one the API no longer knows', async () => {
    expect((await ask('GET', 'account')).status).toBe(401);
    expect(api).not.toHaveBeenCalled();

    api.mockReturnValue({ status: 401, body: { code: 'signed-out' } });
    const answer = await ask('GET', 'account', { cookie: 'studio_session=old' });
    expect(answer.status).toBe(401);
    expect(cookiesOf(answer)[0]).toMatch(/^studio_session=;/);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('renews our own bearer once', async () => {
    api.mockReturnValueOnce({ status: 401, body: { message: 'Expired' } });

    expect((await ask('GET', 'account', { cookie: 'studio_session=t' })).status).toBe(200);
  });

  it('passes a refusal on with its code, and a silence as one', async () => {
    api.mockReturnValueOnce({ status: 409, body: { code: 'post-changed' } });
    const refused = await ask('POST', 'publications', { cookie: 'studio_session=t', body: {} });
    expect([refused.status, await refused.json()]).toEqual([409, { data: { code: 'post-changed' } }]);

    api.mockRejectedValueOnce(new Error('timed out'));
    const silent = await ask('POST', 'publications', { cookie: 'studio_session=t', body: {} });
    expect([silent.status, await silent.json()]).toEqual([504, { data: { code: 'no-answer' } }]);
    expect(api).toHaveBeenCalledTimes(2);
  });

  it('is never kept', async () => {
    expect((await ask('GET', 'account', { cookie: 'studio_session=t' })).headers.get('cache-control')).toBe('no-store');
  });
});

describe('signing in with Bluesky', () => {
  it.each([
    ['', 'https://bsky.social'], ['@Me.Bsky.social ', 'me.bsky.social'], ['me', undefined],
    ['https://evil.example', undefined], ['127.0.0.1', undefined], [{}, undefined],
  ])('takes %j as %j', (typed, account) => {
    expect(accountFrom(typed)).toBe(account);
  });

  it('opens a session in a cookie no script can read', async () => {
    api.mockReturnValue({ status: 201, body: { token: 'opaque', seconds: 86_400 } });
    const started = await ask('POST', 'bluesky/start', { body: { key: 'door', handle: 'me.example' } });
    expect(await started.json()).toEqual({ url: 'https://bsky.social/oauth' });
    expect(sent(started)).not.toContain('state-1');

    const back = await ask('GET', 'bluesky/callback?code=c&state=state-1', { cookie: sent(started), headers: { 'sec-fetch-site': 'cross-site' } });
    expect([back.status, back.headers.get('location')]).toEqual([303, '/studio/door']);
    expect(api.mock.calls[0]).toMatchObject(['https://api.example/api/studio/sessions', { body: { did: 'did:plc:me', handle: 'me.example' } }]);

    // The form the API checks, spelled out rather than taken from our own code.
    const { until, proof } = api.mock.calls[0][1].body;
    expect(until - Date.now() / 1_000).toBeGreaterThan(60);
    expect(until - Date.now() / 1_000).toBeLessThanOrEqual(120);
    expect(proof).toBe(createHmac('sha256', 'site-key').update(`studio session\ndid:plc:me\nme.example\n${until}`).digest('hex'));

    const session = cookiesOf(back).find((cookie) => cookie.startsWith('studio_session=opaque'));
    for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Max-Age=86400', 'Path=/api/studio']) expect(session).toContain(attribute);
    expect(cookiesOf(back)).toContainEqual(expect.stringMatching(/^studio_bluesky=;/));
  });

  it.each([{}, { key: 'tiktok' }, { key: '' }])('starts nothing for a page opened elsewhere: %j', async (body) => {
    identity.startSignIn.mockClear();
    const answer = await ask('POST', 'bluesky/start', { body: { handle: 'me.example', ...body } });

    expect(answer.status).toBe(404);
    expect(identity.startSignIn).not.toHaveBeenCalled();
  });

  it('opens nothing without the key that signs for it', async () => {
    studioSiteKey = '';
    const started = await ask('POST', 'bluesky/start', { body: { key: 'door' } });
    const back = await ask('GET', 'bluesky/callback?code=c&state=state-1', { cookie: sent(started) });

    expect(problemOf(back)).toBe('busy');
    expect(api).not.toHaveBeenCalled();
  });

  it('refuses a return that this browser did not start, or started too long ago', async () => {
    const mine = sent(await ask('POST', 'bluesky/start', { body: { key: 'door' } }));
    const late = Date.now() + 601_000;

    expect(problemOf(await ask('GET', 'bluesky/callback?code=c&state=state-1'))).toBe('sign-in-expired');
    expect(problemOf(await ask('GET', 'bluesky/callback?code=c&state=other', { cookie: mine }))).toBe('sign-in-expired');
    expect(problemOf(await ask('GET', 'bluesky/callback?code=c&state=state-1', { cookie: mine.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')).replace(/=./, '=_') }))).toBe('sign-in-expired');
    expect(problemOf(await ask('GET', 'bluesky/callback?code=c&state=state-1', { cookie: mine.replace('studio_bluesky', 'studio_tiktok') }))).toBe('sign-in-expired');
    vi.useFakeTimers({ now: late, toFake: ['Date'] });
    expect(problemOf(await ask('GET', 'bluesky/callback?code=c&state=state-1', { cookie: mine }))).toBe('sign-in-expired');
    expect(identity.finishSignIn).not.toHaveBeenCalled();
  });

  it('opens nothing when Bluesky or the API says no', async () => {
    const cookie = sent(await ask('POST', 'bluesky/start', { body: { key: 'door' } }));
    identity.finishSignIn.mockRejectedValueOnce(new Error('denied'));
    expect(problemOf(await ask('GET', 'bluesky/callback?error=access_denied&state=state-1', { cookie }))).toBe('bluesky-sign-in');

    api.mockReturnValue({ status: 403, body: { code: 'barred' } });
    const barred = await ask('GET', 'bluesky/callback?code=c&state=state-1', { cookie });
    expect(problemOf(barred)).toBe('barred');
    expect(sent(barred)).not.toContain('studio_session');
  });
});

describe('connecting TikTok', () => {
  it('asks for two permissions, and hands the code and verifier to the API', async () => {
    const started = await ask('POST', 'tiktok/start', { cookie: 'studio_session=mine' });
    const { url } = await started.json() as { url: string };
    const query = new URL(url).searchParams;
    expect(url).toMatch(/^https:\/\/www\.tiktok\.com\/v2\/auth\/authorize\/\?/);
    expect(query.get('scope')).toBe('user.info.basic,video.publish');
    expect(query.get('redirect_uri')).toBe('https://api.revue-de-presse.org/api/tiktok/oauth/callback');
    expect(query.get('state')).toMatch(/^studio\.[\w-]{32}$/);

    api.mockReturnValue({ status: 204 });
    const back = await ask('GET', `tiktok/callback?code=c&state=${query.get('state')}`, { cookie: `studio_session=mine; ${sent(started)}` });
    expect(back.headers.get('location')).toBe('/studio/door');
    expect(api.mock.calls[0]).toMatchObject([
      'https://api.example/api/studio/tiktok/connection',
      { body: { code: 'c', verifier: expect.stringMatching(/^[\w-]{64}$/), redirectUri: 'https://api.revue-de-presse.org/api/tiktok/oauth/callback' }, headers: { 'x-studio-session': 'mine' } },
    ]);
  });

  it('connects nothing for another browser, another state or a refusal', async () => {
    const started = await ask('POST', 'tiktok/start', { cookie: 'studio_session=mine' });
    const state = new URL((await started.json() as { url: string }).url).searchParams.get('state');
    const cookie = `studio_session=mine; ${sent(started)}`;

    expect(problemOf(await ask('GET', `tiktok/callback?code=c&state=${state}`, { cookie: 'studio_session=mine' }))).toBe('sign-in-expired');
    expect(problemOf(await ask('GET', 'tiktok/callback?code=c&state=x', { cookie }))).toBe('sign-in-expired');
    expect(problemOf(await ask('GET', `tiktok/callback?error=access_denied&state=${state}`, { cookie }))).toBe('tiktok-sign-in');
    expect(problemOf(await ask('GET', `tiktok/callback?code=c&state=${state}`, { cookie: sent(started) }))).toBe('signed-out');
    expect(api).not.toHaveBeenCalled();
  });
});

describe('signing out', () => {
  it('closes the session at the API and in the browser', async () => {
    const answer = await ask('DELETE', 'session', { cookie: 'studio_session=mine' });

    expect(answer.status).toBe(204);
    expect(api.mock.calls[0]).toMatchObject(['https://api.example/api/studio/sessions', { method: 'DELETE', headers: { 'x-studio-session': 'mine' } }]);
    expect(cookiesOf(answer)[0]).toMatch(/^studio_session=;/);
  });
});
