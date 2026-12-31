import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/** What a stubbed pipeline hands back: the calls it will answer. */
type Pipeline = Record<string, unknown>;

import { handingNothing, callsOf, handing, serverGlobals, type FetchCall, type Handler, type StubEvent, type UpstreamError } from '../../../test/nitro';

vi.mock('../../utils/tiktokTokenFile', () => ({
  refreshTokenIn: async () => 'rft.test',
  saveRefreshToken: async () => undefined,
}));

vi.mock('node:fs/promises', () => ({
  stat: vi.fn(),
  readFile: vi.fn(),
}));

import { stat, readFile } from 'node:fs/promises';

const CREATOR_INFO = {
  data: {
    creator_nickname: 'Revue de presse',
    creator_avatar_url: null,
    privacy_level_options: ['PUBLIC_TO_EVERYONE', 'SELF_ONLY'],
    comment_disabled: false,
    duet_disabled: false,
    stitch_disabled: false,
    max_video_post_duration_sec: 600,
  },
};

const VALID_BODY = {
  date: '2026-12-15',
  caption: 'Les titres du jour',
  privacyLevel: 'PUBLIC_TO_EVERYONE',
  disableComment: false,
  disableDuet: false,
  disableStitch: false,
  commercialContent: false,
  yourBrand: false,
  brandedContent: false,
};

function stubPipeline(options: { creatorInfo?: Record<string, unknown> } = {}): Pipeline {
  return vi
    .fn()
    .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
    .mockResolvedValueOnce(options.creatorInfo ?? CREATOR_INFO)
    .mockResolvedValueOnce({
      data: { publish_id: 'v_pub_id.123', upload_url: 'https://upload.example.test/v1' },
    })
    .mockResolvedValueOnce({});
}

function setBody(body: unknown): void {
  serverGlobals.readBody = vi.fn().mockResolvedValue(body);
}

let headers: Record<string, string> = {};

function setHeaders(overrides: Record<string, string | undefined> = {}): void {
  headers = { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' };
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined) delete headers[k];
    else headers[k] = v;
  }
  serverGlobals.getHeader = (_event: unknown, name: string) => headers[name.toLowerCase()];
}

beforeEach(() => {
  vi.resetModules();
  vi.mocked(stat).mockResolvedValue({ size: 1_048_576 } as unknown as Awaited<ReturnType<typeof stat>>);
  vi.mocked(readFile).mockResolvedValue(Buffer.alloc(8) as unknown as Awaited<ReturnType<typeof readFile>>);
  serverGlobals.useRuntimeConfig = () => ({
    tiktokClientKey: 'awh4test',
    tiktokClientSecret: 'secret',
    tiktokTokenFile: 'the-publisher’s',
    tiktokRenderDir: '/renders',
  });
  serverGlobals.defineEventHandler = <T,>(handler: Handler<T>) => handler;
  serverGlobals.createError = (e: { statusCode?: number; statusMessage?: string }) => Object.assign(new Error(e.statusMessage ?? 'err'), e);
  setBody(VALID_BODY);
  setHeaders();
});

afterEach(() => {
  vi.clearAllMocks();
  delete serverGlobals.useRuntimeConfig;
  delete serverGlobals.defineEventHandler;
  delete serverGlobals.createError;
  delete serverGlobals.readBody;
  delete serverGlobals.getHeader;
  delete serverGlobals.$fetch;
});

async function handler() {
  return (await import('./publish.post')).default;
}

describe('POST /api/tiktok/publish', () => {
  it('rejects a body with no privacy level', async () => {
    setBody({ ...VALID_BODY, privacyLevel: undefined });
    serverGlobals.$fetch = stubPipeline();

    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 400 });
    expect(serverGlobals.$fetch).not.toHaveBeenCalled();
  });

  it('rejects a date that is not a plain calendar date', async () => {
    setBody({ ...VALID_BODY, date: '../../etc/passwd' });
    serverGlobals.$fetch = stubPipeline();

    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 400 });
    expect(serverGlobals.$fetch).not.toHaveBeenCalled();
  });

  it('rejects a privacy level the creator cannot use', async () => {
    setBody({ ...VALID_BODY, privacyLevel: 'MUTUAL_FOLLOW_FRIENDS' });
    serverGlobals.$fetch = stubPipeline();

    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 400 });
    expect(serverGlobals.$fetch).toHaveBeenCalledTimes(2); // token + creator info, never init
  });

  it('rejects branded content sent as SELF_ONLY', async () => {
    setBody({
      ...VALID_BODY,
      privacyLevel: 'SELF_ONLY',
      commercialContent: true,
      brandedContent: true,
    });
    serverGlobals.$fetch = stubPipeline();

    await expect(handingNothing(await handler())).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: expect.stringMatching(/branded|marque|sponsoris/i),
    });
  });

  it('rejects a date with no rendered video', async () => {
    vi.mocked(stat).mockRejectedValue(Object.assign(new Error('ENOENT'), { code: 'ENOENT' }));
    serverGlobals.$fetch = stubPipeline();

    await expect(handingNothing(await handler())).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: expect.stringContaining('2026-12-15'),
    });

    const initCalls = callsOf(serverGlobals.$fetch).filter((c: FetchCall) =>
      String(c[0]).includes('/post/publish/video/init/'),
    );
    expect(initCalls).toHaveLength(0);
  });

  it('forces disableComment when the creator has comments off', async () => {
    serverGlobals.$fetch = stubPipeline({
      creatorInfo: { data: { ...CREATOR_INFO.data, comment_disabled: true } },
    });

    await handingNothing(await handler());

    const init = callsOf(serverGlobals.$fetch).find((c: FetchCall) =>
      String(c[0]).includes('/post/publish/video/init/'),
    );
    expect(init[1].body.post_info.disable_comment).toBe(true);
  });

  it('sends the operator choices in post_info', async () => {
    setBody({
      ...VALID_BODY,
      privacyLevel: 'SELF_ONLY',
      disableDuet: true,
      commercialContent: true,
      yourBrand: true,
      brandedContent: false,
    });
    serverGlobals.$fetch = stubPipeline();

    await handingNothing(await handler());

    const init = callsOf(serverGlobals.$fetch).find((c: FetchCall) =>
      String(c[0]).includes('/post/publish/video/init/'),
    );
    expect(init[1].body.post_info).toMatchObject({
      title: 'Les titres du jour',
      privacy_level: 'SELF_ONLY',
      disable_duet: true,
      disable_stitch: false,
      brand_organic_toggle: true,
      brand_content_toggle: false,
    });
  });

  it('returns the publish_id from init', async () => {
    serverGlobals.$fetch = stubPipeline();

    await expect(handingNothing(await handler())).resolves.toEqual({
      publishId: 'v_pub_id.123',
      mode: 'direct',
    });
  });
});

describe('POST /api/tiktok/publish — upstream HTTP failures', () => {
  function failingAt(step: 'init' | 'upload'): Pipeline {
    const error: UpstreamError = new Error('upstream refused');
    error.statusCode = 500;

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
      .mockResolvedValueOnce(CREATOR_INFO);

    if (step === 'init') {
      return fetchMock.mockRejectedValueOnce(error);
    }

    return fetchMock
      .mockResolvedValueOnce({
        data: { publish_id: 'v_pub_id.123', upload_url: 'https://upload.example.test/v1' },
      })
      .mockRejectedValueOnce(error);
  }

  it('answers 502 when TikTok refuses the init over HTTP', async () => {
    serverGlobals.$fetch = failingAt('init');

    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 502 });
  });

  it('answers 502 when the video upload fails', async () => {
    serverGlobals.$fetch = failingAt('upload');

    await expect(handingNothing(await handler())).rejects.toMatchObject({
      statusCode: 502,
      statusMessage: expect.stringMatching(/téléversement|envoi/i),
    });
  });
});

describe('POST /api/tiktok/publish — who is allowed to ask', () => {
  it('refuses a form-encoded body, the shape that crosses origins without a preflight', async () => {
    setHeaders({ 'content-type': 'application/x-www-form-urlencoded' });
    serverGlobals.$fetch = stubPipeline();

    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 415 });
    expect(serverGlobals.$fetch).not.toHaveBeenCalled();
    expect(serverGlobals.readBody).not.toHaveBeenCalled();
  });

  it('refuses a request a browser marks as cross-site', async () => {
    setHeaders({ 'sec-fetch-site': 'cross-site' });
    serverGlobals.$fetch = stubPipeline();

    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 403 });
    expect(serverGlobals.$fetch).not.toHaveBeenCalled();
  });

  it('accepts the studio page itself', async () => {
    setHeaders();
    serverGlobals.$fetch = stubPipeline();

    await expect(handingNothing(await handler())).resolves.toEqual({
      publishId: 'v_pub_id.123',
      mode: 'direct',
    });
  });
});

describe('POST /api/tiktok/publish — every page rule enforced again', () => {
  it('refuses commercial content with neither kind declared', async () => {
    setBody({ ...VALID_BODY, commercialContent: true, yourBrand: false, brandedContent: false });
    serverGlobals.$fetch = stubPipeline();

    await expect(handingNothing(await handler())).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: expect.stringMatching(/marque|sponsoris/i),
    });
  });
});

describe('POST /api/tiktok/publish — the scope hint travels', () => {
  it('answers 401 naming the missing scope, as creator-info does', async () => {
    const upstream: UpstreamError = new Error('[POST] "creator_info/query": 401');
    upstream.statusCode = 401;
    serverGlobals.$fetch = vi
      .fn()
      .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
      .mockRejectedValueOnce(upstream);

    await expect(handingNothing(await handler())).rejects.toMatchObject({
      statusCode: 401,
      statusMessage: expect.stringContaining('video.publish'),
    });
  });
});

describe('POST /api/tiktok/publish — what TikTok actually said', () => {
  it('carries TikTok’s own error code, not just the HTTP status', async () => {
    const upstream: UpstreamError = new Error('[POST] "video/init/": 403');
    upstream.statusCode = 403;
    upstream.data = {
      error: { code: 'spam_risk_too_many_posts', message: 'try again later' },
    };
    serverGlobals.$fetch = vi
      .fn()
      .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
      .mockResolvedValueOnce(CREATOR_INFO)
      .mockRejectedValueOnce(upstream);

    await expect(handingNothing(await handler())).rejects.toMatchObject({
      statusCode: 502,
      statusMessage: expect.stringContaining('spam_risk_too_many_posts'),
    });
  });

  it('keeps TikTok’s free-text error message in the log, not in the answer', async () => {
    const upstream: UpstreamError = new Error('[POST] "video/init/": 403');
    upstream.statusCode = 403;
    upstream.data = {
      error: { code: 'spam_risk_too_many_posts', message: 'try again later' },
    };
    serverGlobals.$fetch = vi
      .fn()
      .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
      .mockResolvedValueOnce(CREATOR_INFO)
      .mockRejectedValueOnce(upstream);

    await expect(handingNothing(await handler())).rejects.toMatchObject({
      statusCode: 502,
      statusMessage: expect.not.stringContaining('try again later'),
    });
  });
});

describe('POST /api/tiktok/publish — when Direct Post is not yet permitted', () => {
  function unaudited(): Pipeline {
    const refusal: UpstreamError = new Error('[POST] "video/init/": 403');
    refusal.statusCode = 403;
    refusal.data = {
      error: { code: 'unaudited_client_can_only_post_to_private_accounts', message: 'x' },
    };

    return vi
      .fn()
      .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
      .mockResolvedValueOnce(CREATOR_INFO)
      .mockRejectedValueOnce(refusal)
      .mockResolvedValueOnce({
        data: { publish_id: 'v_inbox.9', upload_url: 'https://upload.example.test/i' },
      })
      .mockResolvedValueOnce({});
  }

  it('delivers the video to the inbox and says that is what it did', async () => {
    serverGlobals.$fetch = unaudited();

    await expect(handingNothing(await handler())).resolves.toEqual({
      publishId: 'v_inbox.9',
      mode: 'inbox',
    });
  });

  it('sends no post_info to the inbox, which has nowhere to put it', async () => {
    serverGlobals.$fetch = unaudited();

    await handingNothing(await handler());

    const inbox = callsOf(serverGlobals.$fetch).find((c: FetchCall) =>
      String(c[0]).includes('/inbox/video/init/'),
    );
    expect(inbox).toBeDefined();
    expect(inbox[1].body.post_info).toBeUndefined();
  });

  it('reports a real Direct Post as a direct one', async () => {
    serverGlobals.$fetch = stubPipeline();

    await expect(handingNothing(await handler())).resolves.toEqual({
      publishId: 'v_pub_id.123',
      mode: 'direct',
    });
  });

  it('does not fall back for a refusal that falling back would not fix', async () => {
    const other: UpstreamError = new Error('[POST] "video/init/": 403');
    other.statusCode = 403;
    other.data = { error: { code: 'spam_risk_too_many_posts', message: 'x' } };
    serverGlobals.$fetch = vi
      .fn()
      .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
      .mockResolvedValueOnce(CREATOR_INFO)
      .mockRejectedValueOnce(other);

    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 502 });
  });
});

describe('POST /api/tiktok/publish, told too much', () => {
  it('refuses a request that does not say where it was made', async () => {
    setHeaders({ 'sec-fetch-site': undefined });
    serverGlobals.$fetch = stubPipeline();
    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 403 });
  });

  it('keeps the address it uploads to from whoever reads the failure', async () => {
    const secret = 'https://upload.example.test/v1?upload_token=secret';
    serverGlobals.$fetch = vi
      .fn()
      .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
      .mockResolvedValueOnce(CREATOR_INFO)
      .mockResolvedValueOnce({ data: { publish_id: 'v', upload_url: secret } })
      .mockRejectedValueOnce(Object.assign(new Error(`[PUT] "${secret}": 500`), { statusCode: 500 }));
    await expect(handingNothing(await handler())).rejects.toMatchObject({
      statusCode: 502,
      statusMessage: expect.not.stringContaining('upload'),
    });
  });
});
