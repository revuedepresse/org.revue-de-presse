import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { callsOf, handing, serverGlobals, type FetchCall, type Handler, type StubEvent, type UpstreamError } from '../../test/nitro';

type Config = {
  tiktokClientKey?: string;
  tiktokClientSecret?: string;
  tiktokRefreshToken?: string;
};

function stubConfig(config: Config): void {
  serverGlobals.useRuntimeConfig = () => ({
    tiktokClientKey: 'awh4test',
    tiktokClientSecret: 'secret',
    tiktokRefreshToken: 'rft.test',
    ...config,
  });
}

beforeEach(() => {
  vi.resetModules();
  stubConfig({});
});

afterEach(() => {
  delete serverGlobals.useRuntimeConfig;
  delete serverGlobals.$fetch;
});

describe('getTikTokAccessToken', () => {
  it('throws TikTokAuthUnavailable when no refresh token is configured', async () => {
    stubConfig({ tiktokRefreshToken: '' });
    serverGlobals.$fetch = vi.fn();

    const { getTikTokAccessToken, TikTokAuthUnavailable } = await import('./tiktokToken');

    await expect(getTikTokAccessToken()).rejects.toBeInstanceOf(TikTokAuthUnavailable);
    expect(serverGlobals.$fetch).not.toHaveBeenCalled();
  });

  it('throws TikTokAuthUnavailable when TikTok rejects the refresh token', async () => {
    serverGlobals.$fetch = vi.fn().mockResolvedValue({
      error: 'invalid_grant',
      error_description: 'Refresh token is invalid or expired.',
    });

    const { getTikTokAccessToken, TikTokAuthUnavailable } = await import('./tiktokToken');

    await expect(getTikTokAccessToken()).rejects.toBeInstanceOf(TikTokAuthUnavailable);
  });

  it('returns the access token from the refresh exchange', async () => {
    serverGlobals.$fetch = vi.fn().mockResolvedValue({
      access_token: 'act.granted',
      expires_in: 3600,
      refresh_token: 'rft.rotated',
    });

    const { getTikTokAccessToken } = await import('./tiktokToken');

    await expect(getTikTokAccessToken()).resolves.toBe('act.granted');
  });

  it('reuses the cached token within its lifetime', async () => {
    serverGlobals.$fetch = vi.fn().mockResolvedValue({
      access_token: 'act.granted',
      expires_in: 3600,
    });

    const { getTikTokAccessToken } = await import('./tiktokToken');

    await getTikTokAccessToken();
    await getTikTokAccessToken();

    expect(serverGlobals.$fetch).toHaveBeenCalledTimes(1);
  });

  it('refreshes again once the cached token is within 60s of expiry', async () => {
    serverGlobals.$fetch = vi.fn().mockResolvedValue({
      access_token: 'act.granted',
      expires_in: 30,
    });

    const { getTikTokAccessToken } = await import('./tiktokToken');

    await getTikTokAccessToken();
    await getTikTokAccessToken();

    expect(serverGlobals.$fetch).toHaveBeenCalledTimes(2);
  });
});

describe('getTikTokAccessToken — TikTok answers non-2xx', () => {
  it('names the bootstrap when the refresh token is rejected over HTTP', async () => {
    const upstream: UpstreamError = new Error('[POST] "oauth/token": 400');
    upstream.statusCode = 400;
    serverGlobals.$fetch = vi.fn().mockRejectedValue(upstream);

    const { getTikTokAccessToken, TikTokAuthUnavailable } = await import('./tiktokToken');

    await expect(getTikTokAccessToken()).rejects.toBeInstanceOf(TikTokAuthUnavailable);
    await expect(getTikTokAccessToken()).rejects.toThrow(/tiktok-bootstrap/);
  });
});
