import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { handing, nothing, serverGlobals, type Handler } from '../../../test/nitro';

const SIZE = 9_092_699;

vi.mock('node:fs/promises', () => ({ stat: vi.fn() }));
vi.mock('node:fs', () => ({ createReadStream: vi.fn() }));

import { stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';

const destroy = vi.fn();
const closing: (() => void)[] = [];

let headers: Record<string, string> = {};
let setHeaders: Record<string, string> = {};

beforeEach(() => {
  vi.resetModules();
  headers = {};
  setHeaders = {};
  vi.mocked(stat).mockResolvedValue({ size: SIZE } as unknown as Awaited<ReturnType<typeof stat>>);
  closing.length = 0;
  vi.mocked(createReadStream).mockReturnValue({ destroy } as never);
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

const asking = async (): Promise<unknown> => {
  const event = nothing();
  const once = (_name: string, closed: () => void): void => void closing.push(closed);
  return handing(await handler(), { ...event, node: { res: { ...event.node.res, once } } });
};

describe('GET /api/tiktok/render', () => {
  it('advertises range support, so a video element can start before the file ends', async () => {
    await asking();

    expect(setHeaders['accept-ranges']).toBe('bytes');
    expect(setHeaders['content-type']).toBe('video/mp4');
  });

  it('serves just the bytes asked for, as a 206', async () => {
    headers.range = 'bytes=0-1023';

    await asking();

    expect(serverGlobals.setResponseStatus).toHaveBeenCalledWith(expect.anything(), 206);
    expect(setHeaders['content-range']).toBe(`bytes 0-1023/${SIZE}`);
    expect(setHeaders['content-length']).toBe('1024');
    expect(createReadStream).toHaveBeenCalledWith('/renders/2026-12-12.mp4', { start: 0, end: 1023 });
  });

  it('serves an open-ended range to the end of the file', async () => {
    headers.range = `bytes=${SIZE - 10}-`;

    await asking();

    expect(setHeaders['content-range']).toBe(`bytes ${SIZE - 10}-${SIZE - 1}/${SIZE}`);
    expect(setHeaders['content-length']).toBe('10');
  });

  it('caps a range larger than the maximum chunk', async () => {
    headers.range = `bytes=0-${SIZE - 1}`;

    await asking();

    expect(setHeaders['content-range']).toBe(`bytes 0-${8 * 1024 * 1024 - 1}/${SIZE}`);
    expect(setHeaders['content-length']).toBe(String(8 * 1024 * 1024));
    expect(createReadStream).toHaveBeenCalledWith('/renders/2026-12-12.mp4', {
      start: 0,
      end: 8 * 1024 * 1024 - 1,
    });
  });

  it('refuses a range that starts past the end', async () => {
    headers.range = `bytes=${SIZE + 5}-`;

    await expect(asking()).rejects.toMatchObject({ statusCode: 416 });
  });

  it('still serves the whole file when nothing asks for a range', async () => {
    await asking();

    expect(serverGlobals.setResponseStatus).not.toHaveBeenCalled();
    expect(createReadStream).toHaveBeenCalledWith('/renders/2026-12-12.mp4', {
      start: 0,
      end: SIZE - 1,
    });
  });

  it('refuses a date that is not a plain calendar date', async () => {
    serverGlobals.getQuery = () => ({ date: '../../etc/passwd' });

    await expect(asking()).rejects.toMatchObject({ statusCode: 400 });
    expect(createReadStream).not.toHaveBeenCalled();
  });

  it('answers 404 when no render exists for that date', async () => {
    vi.mocked(stat).mockRejectedValue(new Error('ENOENT'));

    await expect(asking()).rejects.toMatchObject({ statusCode: 404 });
  });

  it('lets the file go when the browser stops listening', async () => {
    await asking();

    expect(destroy).not.toHaveBeenCalled();
    for (const closed of closing) closed();
    expect(destroy).toHaveBeenCalled();
  });
});
