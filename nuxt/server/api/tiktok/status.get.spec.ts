import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/** What a stubbed pipeline hands back: the calls it will answer. */
type Pipeline = Record<string, unknown>;

import { tokenFile } from '../../../test/token-file';
import { handingNothing, callsOf, handing, serverGlobals, type FetchCall, type Handler, type StubEvent, type UpstreamError } from '../../../test/nitro';

function stubFetch(statusPayload: unknown): Pipeline {
  return vi
    .fn()
    .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
    .mockResolvedValueOnce(statusPayload);
}

function setQuery(query: Record<string, string>): void {
  serverGlobals.getQuery = () => query;
}

beforeEach(() => {
  vi.resetModules();
  serverGlobals.useRuntimeConfig = () => ({
    tiktokClientKey: 'awh4test',
    tiktokClientSecret: 'secret',
    tiktokTokenFile: tokenFile(),
  });
  serverGlobals.defineEventHandler = <T,>(handler: Handler<T>) => handler;
  serverGlobals.createError = (e: { statusCode?: number; statusMessage?: string }) => Object.assign(new Error(e.statusMessage ?? 'err'), e);
  setQuery({ publishId: 'v_pub_id.123' });
});

afterEach(() => {
  delete serverGlobals.useRuntimeConfig;
  delete serverGlobals.defineEventHandler;
  delete serverGlobals.createError;
  delete serverGlobals.getQuery;
  delete serverGlobals.$fetch;
});

async function handler() {
  return (await import('./status.get')).default;
}

describe('GET /api/tiktok/status', () => {
  it('requires a publishId', async () => {
    setQuery({});
    serverGlobals.$fetch = stubFetch({ data: { status: 'PROCESSING_UPLOAD' } });

    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 400 });
    expect(serverGlobals.$fetch).not.toHaveBeenCalled();
  });

  it('returns the status TikTok reports', async () => {
    serverGlobals.$fetch = stubFetch({ data: { status: 'PROCESSING_UPLOAD' } });

    await expect(handingNothing(await handler())).resolves.toEqual({ status: 'PROCESSING_UPLOAD' });
  });

  it('surfaces fail_reason when publishing failed', async () => {
    serverGlobals.$fetch = stubFetch({
      data: { status: 'FAILED', fail_reason: 'video_pull_failed' },
    });

    await expect(handingNothing(await handler())).resolves.toMatchObject({
      status: 'FAILED',
      failReason: 'video_pull_failed',
    });
  });

  it('returns publicaly_available_post_id as postIds', async () => {
    serverGlobals.$fetch = stubFetch({
      data: {
        status: 'PUBLISH_COMPLETE',
        publicaly_available_post_id: ['7301234567890123456'],
      },
    });

    await expect(handingNothing(await handler())).resolves.toMatchObject({
      status: 'PUBLISH_COMPLETE',
      postIds: ['7301234567890123456'],
    });
  });
});

describe('GET /api/tiktok/status — upstream HTTP failures', () => {
  it('answers 502, not a bare FetchError, when status/fetch refuses', async () => {
    const upstream: UpstreamError = new Error('[POST] "status/fetch": 503');
    upstream.statusCode = 503;
    serverGlobals.$fetch = vi
      .fn()
      .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
      .mockRejectedValueOnce(upstream);

    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 502 });
  });
});

describe('GET /api/tiktok/status — enough to tell a stall from a failure', () => {
  it('reports how many bytes TikTok has, so a stuck upload is distinguishable', async () => {
    serverGlobals.$fetch = vi
      .fn()
      .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
      .mockResolvedValueOnce({
        data: { status: 'PROCESSING_UPLOAD', uploaded_bytes: 9092699 },
      });

    const result = await handingNothing(await handler());

    expect(result).toMatchObject({ status: 'PROCESSING_UPLOAD', uploadedBytes: 9092699 });
  });
});
