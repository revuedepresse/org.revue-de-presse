import { describe, expect, it, vi, beforeEach } from 'vitest';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publishVideo } from '../src/tiktok/publish.ts';
import {
  TikTokInitError,
  TikTokPublishFailedError,
  TikTokStatusTimeoutError,
} from '../src/tiktok/types.ts';

function mp4Path(): string {
  const dir = mkdtempSync(join(tmpdir(), 'pub-'));
  const path = join(dir, 'x.mp4');
  writeFileSync(path, Buffer.alloc(1024, 0));
  return path;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('publishVideo', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('inbox mode: init -> upload -> status -> INBOX_DELIVERED', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: { publish_id: 'p1', upload_url: 'https://upload.example/u' } }))
      .mockResolvedValueOnce(new Response('', { status: 201 }))
      .mockResolvedValueOnce(jsonResponse({ data: { status: 'SEND_TO_USER_INBOX' } }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await publishVideo({
      accessToken: 'at',
      mp4Path: mp4Path(),
      caption: '',
      mode: 'inbox',
      pollIntervalMs: 1,
      pollTimeoutMs: 5000,
    });
    expect(result.publishId).toBe('p1');
    expect(result.finalStatus).toBe('INBOX_DELIVERED');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/inbox\/video\/init/);

    const initBody = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(initBody.source_info.source).toBe('FILE_UPLOAD');
    expect(initBody.post_info).toBeUndefined();
  });

  it('maps publicaly_available_post_id onto postUrls when TikTok reports one', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: { publish_id: 'p3', upload_url: 'https://upload.example/u' } }))
      .mockResolvedValueOnce(new Response('', { status: 201 }))
      .mockResolvedValueOnce(jsonResponse({
        data: { status: 'PUBLISH_COMPLETE', publicaly_available_post_id: ['7400000000000000001'] },
      }));
    vi.stubGlobal('fetch', fetchMock);

    const r = await publishVideo({
      accessToken: 'at',
      mp4Path: mp4Path(),
      caption: 'hello',
      mode: 'inbox',
      pollIntervalMs: 1,
      pollTimeoutMs: 5000,
    });
    expect(r.postUrls).toEqual([
      'https://www.tiktok.com/@revue_2_presse/video/7400000000000000001',
    ]);
  });

  it('inbox mode INBOX_DELIVERED leaves postUrls undefined', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: { publish_id: 'p4', upload_url: 'https://upload.example/u' } }))
      .mockResolvedValueOnce(new Response('', { status: 201 }))
      .mockResolvedValueOnce(jsonResponse({ data: { status: 'SEND_TO_USER_INBOX' } }));
    vi.stubGlobal('fetch', fetchMock);

    const r = await publishVideo({
      accessToken: 'at',
      mp4Path: mp4Path(),
      caption: '',
      mode: 'inbox',
      pollIntervalMs: 1,
      pollTimeoutMs: 5000,
    });
    expect(r.postUrls).toBeUndefined();
  });

  it('upload PUT sets video/mp4 + Content-Range', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: { publish_id: 'p', upload_url: 'https://upload.example/u' } }))
      .mockResolvedValueOnce(new Response('', { status: 201 }))
      .mockResolvedValueOnce(jsonResponse({ data: { status: 'SEND_TO_USER_INBOX' } }));
    vi.stubGlobal('fetch', fetchMock);
    await publishVideo({ accessToken: 'at', mp4Path: mp4Path(), caption: '', mode: 'inbox', pollIntervalMs: 1, pollTimeoutMs: 5000 });
    const uploadInit = fetchMock.mock.calls[1][1];
    expect(String(fetchMock.mock.calls[1][0])).toBe('https://upload.example/u');
    expect(uploadInit.method).toBe('PUT');
    expect(uploadInit.headers['Content-Type']).toBe('video/mp4');
    expect(uploadInit.headers['Content-Range']).toBe('bytes 0-1023/1024');
  });

  it('throws TikTokInitError on non-2xx init', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('boom', { status: 500 })));
    await expect(publishVideo({
      accessToken: 'at', mp4Path: mp4Path(), caption: '', mode: 'inbox',
      pollIntervalMs: 1, pollTimeoutMs: 1000,
    })).rejects.toBeInstanceOf(TikTokInitError);
  });

  it('throws TikTokPublishFailedError when status -> FAILED', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: { publish_id: 'p', upload_url: 'https://u' } }))
      .mockResolvedValueOnce(new Response('', { status: 201 }))
      .mockResolvedValueOnce(jsonResponse({ data: { status: 'FAILED', fail_reason: 'too_short' } })));
    await expect(publishVideo({
      accessToken: 'at', mp4Path: mp4Path(), caption: '', mode: 'inbox',
      pollIntervalMs: 1, pollTimeoutMs: 5000,
    })).rejects.toBeInstanceOf(TikTokPublishFailedError);
  });
});

describe('publishVideo never posts publicly', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('fills the inbox and sends no privacy_level, whatever mode it is handed', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: { publish_id: 'p1', upload_url: 'https://upload.example/u' } }))
      .mockResolvedValueOnce(new Response('', { status: 201 }))
      .mockResolvedValueOnce(jsonResponse({ data: { status: 'SEND_TO_USER_INBOX' } }));
    vi.stubGlobal('fetch', fetchMock);

    await publishVideo({
      accessToken: 'at',
      mp4Path: mp4Path(),
      caption: 'une légende',
      // @ts-expect-error retired mode, kept here to prove it cannot post
      mode: 'direct',
      pollIntervalMs: 1,
      pollTimeoutMs: 5000,
    });

    const [initUrl, initCall] = fetchMock.mock.calls[0];
    expect(String(initUrl)).toContain('/inbox/video/init/');
    const initBody = JSON.parse(String(initCall.body));
    expect(initBody.post_info).toBeUndefined();
    expect(JSON.stringify(initBody)).not.toContain('privacy_level');
  });

  it('keeps polling when the status endpoint answers 500, rather than calling the publish failed', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: { publish_id: 'p1', upload_url: 'https://upload.example/u' } }))
      .mockResolvedValueOnce(new Response('', { status: 201 }))
      .mockResolvedValueOnce(new Response('upstream', { status: 500 }))
      .mockResolvedValueOnce(jsonResponse({ data: { status: 'SEND_TO_USER_INBOX' } }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await publishVideo({
      accessToken: 'at',
      mp4Path: mp4Path(),
      caption: '',
      mode: 'inbox',
      pollIntervalMs: 1,
      pollTimeoutMs: 5000,
    });

    expect(result.finalStatus).toBe('INBOX_DELIVERED');
  });

  it('keeps polling when the status request itself fails to reach TikTok', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: { publish_id: 'p1', upload_url: 'https://upload.example/u' } }))
      .mockResolvedValueOnce(new Response('', { status: 201 }))
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(jsonResponse({ data: { status: 'PUBLISH_COMPLETE', publicaly_available_post_id: ['7'] } }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await publishVideo({
      accessToken: 'at',
      mp4Path: mp4Path(),
      caption: '',
      mode: 'inbox',
      pollIntervalMs: 1,
      pollTimeoutMs: 5000,
    });

    expect(result.finalStatus).toBe('PUBLISHED');
  });

  it('still reports a publish TikTok rejected, which no retry can help', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: { publish_id: 'p1', upload_url: 'https://upload.example/u' } }))
      .mockResolvedValueOnce(new Response('', { status: 201 }))
      .mockResolvedValueOnce(jsonResponse({ data: { status: 'FAILED', fail_reason: 'picture_size_check_failed' } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(publishVideo({
      accessToken: 'at',
      mp4Path: mp4Path(),
      caption: '',
      mode: 'inbox',
      pollIntervalMs: 1,
      pollTimeoutMs: 5000,
    })).rejects.toThrow(TikTokPublishFailedError);
  });

  it('stops retrying a status endpoint that never recovers, and says the upload is unconfirmed', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: { publish_id: 'p1', upload_url: 'https://upload.example/u' } }))
      .mockResolvedValueOnce(new Response('', { status: 201 }))
      // a fresh Response per call: a body can only be read once, and the
      // poll reads every answer it gets
      .mockImplementation(() => Promise.resolve(new Response('upstream', { status: 500 })));
    vi.stubGlobal('fetch', fetchMock);

    const failure = await publishVideo({
      accessToken: 'at',
      mp4Path: mp4Path(),
      caption: '',
      mode: 'inbox',
      pollIntervalMs: 1,
      pollTimeoutMs: 40,
    }).catch((error: unknown) => error);

    // The id is what a person needs to confirm the upload by hand, so a
    // timeout has to carry it rather than only the elapsed milliseconds.
    expect(failure).toBeInstanceOf(TikTokStatusTimeoutError);
    expect(String(failure)).toContain('p1');
  });
});
