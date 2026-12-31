import { chmodSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { serverGlobals, type UpstreamError } from '../../test/nitro';

type Config = {
  tiktokClientKey?: string;
  tiktokClientSecret?: string;
  tiktokTokenFile?: string;
};

let folder = '';
let file = '';

function stubConfig(config: Config): void {
  serverGlobals.useRuntimeConfig = () => ({
    tiktokClientKey: 'awh4test',
    tiktokClientSecret: 'secret',
    tiktokTokenFile: file,
    ...config,
  });
}

const answering = (over: object = {}) =>
  vi.fn().mockResolvedValue({
    access_token: 'act.granted',
    expires_in: 3600,
    refresh_token: 'rft.rotated',
    ...over,
  });

const tokenSentAt = (fetching: ReturnType<typeof answering>, call: number): string | null =>
  new URLSearchParams(String(fetching.mock.calls[call]?.[1]?.body)).get('refresh_token');

beforeEach(() => {
  vi.resetModules();
  folder = mkdtempSync(join(tmpdir(), 'studio-token-'));
  file = join(folder, 'publisher');
  writeFileSync(file, 'TIKTOK_CLIENT_KEY=ck\nTIKTOK_REFRESH_TOKEN=rft.test\nPUBLISH_MODE=draft\n');
  stubConfig({});
});

afterEach(() => {
  chmodSync(folder, 0o700);
  rmSync(folder, { recursive: true, force: true });
  delete serverGlobals.useRuntimeConfig;
  delete serverGlobals.$fetch;
});

describe('getTikTokAccessToken', () => {
  it('exchanges nothing where there is no file to save the next token in', async () => {
    stubConfig({ tiktokTokenFile: '' });
    serverGlobals.$fetch = vi.fn();

    const { getTikTokAccessToken, TikTokAuthUnavailable } = await import('./tiktokToken');

    await expect(getTikTokAccessToken()).rejects.toBeInstanceOf(TikTokAuthUnavailable);
    await expect(getTikTokAccessToken()).rejects.toThrow(/NUXT_TIKTOK_TOKEN_FILE/);
    expect(serverGlobals.$fetch).not.toHaveBeenCalled();
  });

  it.each([
    ['is missing', () => rmSync(file)],
    ['names no token', () => writeFileSync(file, 'TIKTOK_REFRESH_TOKEN=\n')],
    ['cannot be replaced', () => chmodSync(folder, 0o500)],
  ])('exchanges nothing when the file %s', async (_what, spoil) => {
    spoil();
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

  it('saves the token it is handed where the daily publisher reads it, and nothing else', async () => {
    const fetching = answering();
    serverGlobals.$fetch = fetching;

    const { getTikTokAccessToken } = await import('./tiktokToken');

    await expect(getTikTokAccessToken()).resolves.toBe('act.granted');
    expect(tokenSentAt(fetching, 0)).toBe('rft.test');
    expect(readFileSync(file, 'utf8')).toBe(
      'TIKTOK_CLIENT_KEY=ck\nTIKTOK_REFRESH_TOKEN=rft.rotated\nPUBLISH_MODE=draft\n',
    );
    expect(statSync(file).mode & 0o777).toBe(0o600);
  });

  it('reads the file again for each exchange, since the publisher rotates it too', async () => {
    const fetching = answering({ expires_in: 30 });
    serverGlobals.$fetch = fetching;

    const { getTikTokAccessToken } = await import('./tiktokToken');

    await getTikTokAccessToken();
    writeFileSync(file, "TIKTOK_REFRESH_TOKEN='rft.of-the-publisher'\n");
    await getTikTokAccessToken();

    expect(tokenSentAt(fetching, 1)).toBe('rft.of-the-publisher');
  });

  it('leaves the file alone when TikTok hands back no other token', async () => {
    serverGlobals.$fetch = answering({ refresh_token: undefined });

    const { getTikTokAccessToken } = await import('./tiktokToken');
    await getTikTokAccessToken();

    expect(readFileSync(file, 'utf8')).toContain('TIKTOK_REFRESH_TOKEN=rft.test\n');
  });

  it('refuses a token that would write a line of its own', async () => {
    serverGlobals.$fetch = answering({ refresh_token: 'rft\nPUBLISH_MODE=direct' });

    const { getTikTokAccessToken, TikTokAuthUnavailable } = await import('./tiktokToken');

    await expect(getTikTokAccessToken()).rejects.toBeInstanceOf(TikTokAuthUnavailable);
    expect(readFileSync(file, 'utf8')).toContain('TIKTOK_REFRESH_TOKEN=rft.test\n');
  });

  it('reuses the cached token within its lifetime', async () => {
    serverGlobals.$fetch = answering();

    const { getTikTokAccessToken } = await import('./tiktokToken');

    await getTikTokAccessToken();
    await getTikTokAccessToken();

    expect(serverGlobals.$fetch).toHaveBeenCalledTimes(1);
  });

  it('does not exchange at every call when TikTok states no lifetime', async () => {
    serverGlobals.$fetch = answering({ expires_in: undefined });

    const { getTikTokAccessToken } = await import('./tiktokToken');

    await getTikTokAccessToken();
    await getTikTokAccessToken();

    expect(serverGlobals.$fetch).toHaveBeenCalledTimes(1);
  });

  it('refreshes again once the cached token is within 60s of expiry', async () => {
    serverGlobals.$fetch = answering({ expires_in: 30 });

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
