import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { handingNothing, callsOf, handing, serverGlobals, type FetchCall, type Handler, type StubEvent, type UpstreamError } from '../../../test/nitro';

const SIZE = 9_092_699;

const read = vi.fn();
const close = vi.fn();

vi.mock('node:fs/promises', () => ({
  stat: vi.fn(),
  open: vi.fn(),
}));

import { stat, open } from 'node:fs/promises';

let headers: Record<string, string> = {};
let setHeaders: Record<string, string> = {};

beforeEach(() => {
  vi.resetModules();
  headers = {};
  setHeaders = {};
  vi.mocked(stat).mockResolvedValue({ size: SIZE } as unknown as Awaited<ReturnType<typeof stat>>);
  read.mockImplementation(async (buffer: Buffer) => ({ bytesRead: buffer.length }));
  close.mockResolvedValue(undefined);
  vi.mocked(open).mockResolvedValue({ read, close } as unknown as Awaited<ReturnType<typeof open>>);
  serverGlobals.useRuntimeConfig = () => ({ tiktokRenderDir: '/renders' });
  serverGlobals.defineEventHandler = <T,>(handler: Handler<T>) => handler;
  serverGlobals.createError = (e: { statusCode?: number; statusMessage?: string }) => Object.assign(new Error(e.statusMessage ?? 'err'), e);
  serverGlobals.getQuery = () => ({ date: '2026-12-12' });
  serverGlobals.getHeader = (_e: unknown, name: string) => headers[name.toLowerCase()];
  serverGlobals.setHeader = (_e: unknown, name: string, value: string) => {
    setHeaders[name.toLowerCase()] = String(value);
  };
  serverGlobals.setResponseStatus = vi.fn();
});

afterEach(() => {
  vi.clearAllMocks();
  for (const key of [
    'useRuntimeConfig',
    'defineEventHandler',
    'createError',
    'getQuery',
    'getHeader',
    'setHeader',
    'setResponseStatus',
  ]) {
    delete globalThis[key];
  }
});

async function handler() {
  return (await import('./render.get')).default;
}

describe('GET /api/tiktok/render', () => {
  it('advertises range support, so a video element can start before the file ends', async () => {
    await handingNothing(await handler());

    expect(setHeaders['accept-ranges']).toBe('bytes');
    expect(setHeaders['content-type']).toBe('video/mp4');
  });

  it('serves just the bytes asked for, as a 206', async () => {
    headers.range = 'bytes=0-1023';

    const body = await handingNothing(await handler());

    expect(serverGlobals.setResponseStatus).toHaveBeenCalledWith(expect.anything(), 206);
    expect(setHeaders['content-range']).toBe(`bytes 0-1023/${SIZE}`);
    expect(setHeaders['content-length']).toBe('1024');
    expect((body as Buffer).length).toBe(1024);
  });

  it('serves an open-ended range to the end of the file', async () => {
    headers.range = `bytes=${SIZE - 10}-`;

    await handingNothing(await handler());

    expect(setHeaders['content-range']).toBe(`bytes ${SIZE - 10}-${SIZE - 1}/${SIZE}`);
    expect(setHeaders['content-length']).toBe('10');
  });

  it('refuses a range that starts past the end', async () => {
    headers.range = `bytes=${SIZE + 5}-`;

    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 416 });
  });

  it('still serves the whole file when nothing asks for a range', async () => {
    const body = await handingNothing(await handler());

    expect(serverGlobals.setResponseStatus).not.toHaveBeenCalled();
    expect((body as Buffer).length).toBe(SIZE);
  });

  it('refuses a date that is not a plain calendar date', async () => {
    serverGlobals.getQuery = () => ({ date: '../../etc/passwd' });

    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 400 });
    expect(open).not.toHaveBeenCalled();
  });

  it('answers 404 when no render exists for that date', async () => {
    vi.mocked(stat).mockRejectedValue(new Error('ENOENT'));

    await expect(handingNothing(await handler())).rejects.toMatchObject({ statusCode: 404 });
  });

  it('closes the file even when reading fails', async () => {
    read.mockRejectedValue(new Error('disk gone'));

    await expect(handingNothing(await handler())).rejects.toThrow();
    expect(close).toHaveBeenCalled();
  });
});
