import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { handingNothing, callsOf, handing, serverGlobals, type FetchCall, type Handler, type StubEvent, type UpstreamError } from '../../../test/nitro';

vi.mock('node:fs/promises', () => ({ readdir: vi.fn() }));

import { readdir } from 'node:fs/promises';

beforeEach(() => {
  vi.resetModules();
  serverGlobals.useRuntimeConfig = () => ({ tiktokRenderDir: '/renders' });
  serverGlobals.defineEventHandler = <T,>(handler: Handler<T>) => handler;
});

afterEach(() => {
  vi.clearAllMocks();
  delete serverGlobals.useRuntimeConfig;
  delete serverGlobals.defineEventHandler;
});

async function handler() {
  return (await import('./renders.get')).default;
}

describe('GET /api/tiktok/renders', () => {
  it('lists the days that have a render, newest first', async () => {
    vi.mocked(readdir).mockResolvedValue(['2026-12-10.mp4', '2026-12-12.mp4'] as unknown as Awaited<ReturnType<typeof readdir>>);

    await expect(handingNothing(await handler())).resolves.toEqual({
      dates: ['2026-12-12', '2026-12-10'],
    });
  });

  it('ignores variant renders the publish route would never find', async () => {
    vi.mocked(readdir).mockResolvedValue([
      '2026-12-12.mp4',
      '2026-12-12-framed.mp4',
      '2026-12-12-sound.mp4',
      'notes.txt',
      'audit',
    ] as unknown as Awaited<ReturnType<typeof readdir>>);

    await expect(handingNothing(await handler())).resolves.toEqual({ dates: ['2026-12-12'] });
  });

  it('reports no days rather than failing when the directory is absent', async () => {
    vi.mocked(readdir).mockRejectedValue(Object.assign(new Error('ENOENT'), { code: 'ENOENT' }));

    await expect(handingNothing(await handler())).resolves.toEqual({ dates: [] });
  });
});
