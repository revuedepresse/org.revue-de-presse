import { existsSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sidecarPathFor, writeSidecarFile, type Sidecar } from '@revue-de-presse/social-shared/sidecar';

import { loadEnv, type Env } from '../env.ts';
import { ThreadsContainerTimeout, ThreadsPublishError } from '../threads/publish.ts';
import { InvalidThread } from './publishThread.ts';
import { EXIT, exitCodeFor, postDailyThread, type DailyDeps } from './postDailyThread.ts';
import { ThreadStateError } from './threadState.ts';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'daily-thread-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const envFor = (overrides: Record<string, string> = {}): Env =>
  loadEnv({
    PUBLISHER_LIST: 'fr',
    DATE_OVERRIDE: '2026-12-28',
    PUBLISH_MODE: 'live',
    THREADS_ACCESS_TOKEN: 'token',
    THREADS_USER_ID: '12345',
    API_CLIENT_SECRET: 'secret',
    THREADS_RENDER_DIR: dir,
    THREADS_MEDIA_DIR: join(dir, 'media'),
    THREADS_MEDIA_BASE_URL: 'https://media.example.org/threads',
    ...overrides,
  }, { moduleDir: dir });

const sidecar = (count = 3): Sidecar => ({
  version: 1,
  date: '2026-12-28',
  list: 'fr',
  ranking: 'likes',
  photographed: Array.from({ length: count }, (_, i) => ({
    rank: i + 1,
    screenName: `outlet${i + 1}.example.org`,
    publicationId: `${i + 1}`,
    url: `https://posts.example.org/${i + 1}`,
    text: `Headline ${i + 1}`,
    date: '2026-12-28T09:00:00+00:00',
  })),
});

async function render(content: Sidecar = sidecar()): Promise<void> {
  await writeSidecarFile(dir, '2026-12-28', content);
  await writeFile(join(dir, '2026-12-28.mp4'), 'video');
}

const videoAnswer = () => new Response(null, { status: 200, headers: { 'content-type': 'video/mp4' } });

function fakes(overrides: Partial<DailyDeps> = {}) {
  const calls: string[] = [];
  let ids = 0;
  const written: string[] = [];
  const deps = {
    fetch: vi.fn(async () => {
      calls.push(existsSync(join(dir, 'media', 'fr-2026-12-28.mp4')) ? 'probe of a staged video' : 'probe of nothing');
      return videoAnswer();
    }),
    fetchVettedAccounts: vi.fn(async () => {
      calls.push('accounts');
      return [{ publisherHandle: 'outlet1.example.org', username: 'outlet_one', evidenceUrl: 'https://example.org' }];
    }),
    refreshToken: vi.fn(async () => 'fresh-token'),
    createVideoContainer: vi.fn(async (_: { userId: string; accessToken: string; videoUrl: string; text?: string; topicTag?: string }) => { calls.push('video'); return `c${++ids}`; }),
    createTextContainer: vi.fn(async (_: { text: string; accessToken: string }) => { calls.push('text'); return `c${++ids}`; }),
    waitForContainer: vi.fn(async () => ({ id: 'c', status: 'FINISHED' as const })),
    publishContainer: vi.fn(async ({ containerId }: { containerId: string }) => `p-${containerId}`),
    write: (text: string) => { written.push(text); },
    log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  };
  Object.assign(deps, overrides);

  return { deps, calls, written };
}

const nothingReachedMeta = (deps: ReturnType<typeof fakes>['deps']) => {
  expect(deps.createVideoContainer).not.toHaveBeenCalled();
  expect(deps.createTextContainer).not.toHaveBeenCalled();
  expect(deps.publishContainer).not.toHaveBeenCalled();
};

describe('postDailyThread', () => {
  it('stages, probes, asks for Threads accounts, then publishes the daily post', async () => {
    await render();
    const { deps, calls } = fakes();

    expect(await postDailyThread(envFor(), deps)).toBe(EXIT.OK);
    expect(calls).toEqual(['probe of a staged video', 'accounts', 'video']);
    expect(deps.fetch).toHaveBeenCalledWith(
      'https://media.example.org/threads/fr-2026-12-28.mp4',
      expect.objectContaining({ method: 'HEAD', redirect: 'manual' }),
    );
    expect(deps.fetchVettedAccounts).toHaveBeenCalledWith('threads');
    expect(deps.createVideoContainer.mock.calls[0]?.[0].text).toContain('@outlet_one');
    expect(deps.createVideoContainer.mock.calls[0]?.[0].accessToken).toBe('fresh-token');
    expect(await readFile(join(dir, 'threads-state.json'), 'utf8')).toContain('completedAt');
  });

  it('publishes nothing, stages nothing and records nothing on a dry run', async () => {
    await render();
    const { deps, written } = fakes();

    expect(await postDailyThread(envFor({ PUBLISH_MODE: '' }), deps)).toBe(EXIT.OK);
    nothingReachedMeta(deps);
    expect(deps.fetch).not.toHaveBeenCalled();
    expect(deps.refreshToken).not.toHaveBeenCalled();
    expect((await readdir(dir)).sort()).toEqual(['2026-12-28.mp4', '2026-12-28.photographed.json']);
    const out = written.join('');
    expect(out).toContain('https://media.example.org/threads/fr-2026-12-28.mp4');
    expect(out.match(/^--- post \d\/1 .*fits/gm)).toHaveLength(1);
  });

  it('refuses a day with no sidecar', async () => {
    const { deps } = fakes();

    expect(await postDailyThread(envFor(), deps)).toBe(EXIT.SIDECAR);
    nothingReachedMeta(deps);
  });

  it('refuses a sidecar that describes another day or list', async () => {
    for (const other of [{ date: '2026-12-27' }, { list: 'us' as const }]) {
      await render({ ...sidecar(), ...other });
      const { deps } = fakes();

      expect(await postDailyThread(envFor(), deps)).toBe(EXIT.SIDECAR);
      nothingReachedMeta(deps);
    }
  });

  it('refuses a day whose render is missing or empty', async () => {
    await writeSidecarFile(dir, '2026-12-28', sidecar());
    const { deps } = fakes();
    expect(await postDailyThread(envFor(), deps)).toBe(EXIT.RENDER_MISSING);

    await writeFile(join(dir, '2026-12-28.mp4'), '');
    expect(await postDailyThread(envFor(), deps)).toBe(EXIT.RENDER_MISSING);
    nothingReachedMeta(deps);
  });

  it('refuses when the video cannot be staged', async () => {
    await render();
    const { deps } = fakes();
    // A file where the directory should be.
    await writeFile(join(dir, 'media'), '');

    expect(await postDailyThread(envFor(), deps)).toBe(EXIT.STAGING);
    nothingReachedMeta(deps);
  });

  it.each([
    ['not found', () => Promise.resolve(new Response(null, { status: 404 }))],
    ['a redirect', () => Promise.resolve(new Response(null, { status: 301 }))],
    ['an error page', () => Promise.resolve(new Response('', { status: 200, headers: { 'content-type': 'text/html' } }))],
    ['no answer', () => Promise.reject(new TypeError('fetch failed'))],
  ])('creates no container when the staged URL gives %s', async (_, answer) => {
    await render();
    const { deps } = fakes({ fetch: vi.fn(answer) });

    expect(await postDailyThread(envFor(), deps)).toBe(EXIT.UNREACHABLE);
    nothingReachedMeta(deps);
  });

  it('publishes without mentions when the accounts cannot be loaded', async () => {
    await render();
    const { deps } = fakes({ fetchVettedAccounts: vi.fn(async () => { throw new Error('down'); }) });

    expect(await postDailyThread(envFor(), deps)).toBe(EXIT.OK);
    expect(deps.createVideoContainer.mock.calls[0]?.[0].text).not.toContain('@');
    expect(deps.log.warn).toHaveBeenCalled();
  });

  it('keeps the current token when it cannot be refreshed', async () => {
    await render();
    const { deps } = fakes({ refreshToken: vi.fn(async () => { throw new Error('too young'); }) });

    expect(await postDailyThread(envFor(), deps)).toBe(EXIT.OK);
    expect(deps.createVideoContainer.mock.calls[0]?.[0].accessToken).toBe('token');
  });

  it('refuses a short sidecar rather than publish a short thread', async () => {
    await render(sidecar(2));
    const { deps } = fakes();

    expect(await postDailyThread(envFor(), deps)).toBe(EXIT.UNRENDERABLE);
    nothingReachedMeta(deps);
    expect(deps.log.error).toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining('names 2 publications'),
    );
  });

  it('does not post a day twice', async () => {
    await render();
    await postDailyThread(envFor(), fakes().deps);
    await rm(join(dir, 'media'), { recursive: true });
    const { deps } = fakes({ fetch: vi.fn(async () => new Response(null, { status: 404 })) });

    expect(await postDailyThread(envFor(), deps)).toBe(EXIT.ALREADY_PUBLISHED);
    expect(existsSync(join(dir, 'media'))).toBe(false);
    expect(deps.fetch).not.toHaveBeenCalled();
    expect(deps.refreshToken).not.toHaveBeenCalled();
    nothingReachedMeta(deps);
  });

  it('still prints a published day on a dry run', async () => {
    await render();
    await postDailyThread(envFor(), fakes().deps);
    const { deps, written } = fakes();

    expect(await postDailyThread(envFor({ PUBLISH_MODE: 'dry' }), deps)).toBe(EXIT.OK);
    expect(written.join('')).toContain('--- post 1/1');
    nothingReachedMeta(deps);
  });

  it('says when another run holds the day', async () => {
    await render();
    await writeFile(
      join(dir, 'threads-state.json.lock'),
      JSON.stringify({ pid: 1, acquiredAt: new Date().toISOString() }),
    );
    const { deps } = fakes();

    expect(await postDailyThread(envFor(), deps)).toBe(EXIT.LOCKED);
    nothingReachedMeta(deps);
  });

  it('refuses over a state file it cannot read', async () => {
    await render();
    await writeFile(join(dir, 'threads-state.json'), 'not json');
    const { deps } = fakes();

    expect(await postDailyThread(envFor(), deps)).toBe(EXIT.STATE);
    nothingReachedMeta(deps);
  });

  it.each([
    [EXIT.FAILED, new ThreadsPublishError('refused')],
    [EXIT.TIMEOUT, new ThreadsContainerTimeout('slow')],
  ])('exits %i when publishing fails that way', async (code, failure) => {
    await render();
    const { deps } = fakes({ waitForContainer: vi.fn(async () => { throw failure; }) });

    expect(await postDailyThread(envFor(), deps)).toBe(code);
  });

  // Literal on purpose: a schedule reads these by value, and the README lists them.
  it('keeps the exit numbers a schedule depends on', () => {
    expect(EXIT).toEqual({
      OK: 0,
      FAILED: 1,
      CONFIG: 2,
      TIMEOUT: 3,
      SIDECAR: 4,
      RENDER_MISSING: 5,
      STAGING: 6,
      UNREACHABLE: 7,
      ALREADY_PUBLISHED: 8,
      LOCKED: 9,
      INVALID_THREAD: 10,
      UNRENDERABLE: 11,
      STATE: 12,
    });
  });

  it('gives a malformed thread its own code', () => {
    expect(exitCodeFor(new InvalidThread('no posts'))).toBe(10);
  });

  it('logs the code and the whole error, cause included', async () => {
    await render();
    await writeFile(join(dir, 'threads-state.json'), 'not json');
    const { deps } = fakes();
    await postDailyThread(envFor(), deps);

    const [fields] = deps.log.error.mock.calls[0] as [{ code: number; err: Error }];
    expect(fields.code).toBe(12);
    expect(fields.err).toBeInstanceOf(ThreadStateError);
    expect(fields.err.cause).toBeInstanceOf(SyntaxError);
  });

  it('keeps the cause behind a refusal', async () => {
    const { deps } = fakes();
    await postDailyThread(envFor(), deps);

    const [fields] = deps.log.error.mock.calls[0] as [{ code: number; err: Error; path: string }];
    expect(fields.code).toBe(4);
    expect(fields.err.cause).toBeInstanceOf(Error);
  });

  it('writes the sidecar path it was looking for', async () => {
    const { deps } = fakes();
    await postDailyThread(envFor(), deps);

    expect(deps.log.error).toHaveBeenCalledWith(
      expect.objectContaining({ path: sidecarPathFor(dir, '2026-12-28') }),
      expect.any(String),
    );
  });
});
