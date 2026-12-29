import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logger } from '@revue-de-presse/social-shared/logger';

import { InvalidThread, publishThread, ThreadAlreadyPublished, ThreadLocked, type PublishThreadDeps } from './publishThread.ts';
import type { ThreadPost } from './renderThread.ts';
import { readThreadRecord, rememberContainer, rememberPost, type ThreadEntry } from './threadState.ts';

// Runs just before the named file operation, standing in for another run acting at that moment.
const race = vi.hoisted(() => ({
  before: null as null | ((op: 'writeFile' | 'stat' | 'unlink', path: string) => Promise<void>),
}));

vi.mock('node:fs/promises', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs/promises')>();
  const raced = <A extends unknown[], R>(op: 'writeFile' | 'stat' | 'unlink', real: (...args: A) => Promise<R>) =>
    async (...args: A): Promise<R> => {
      const hook = race.before;
      if (hook !== null) await hook(op, String(args[0]));
      return real(...args);
    };

  return {
    ...fs,
    writeFile: raced('writeFile', fs.writeFile),
    stat: raced('stat', fs.stat),
    unlink: raced('unlink', fs.unlink),
  };
});

const DATE = '2001-02-03';

const POSTS: ThreadPost[] = Array.from({ length: 7 }, (_, index) => ({
  text: `post ${index}`,
  topicTag: 'Tag',
  ...(index === 0 ? { videoUrl: 'https://example.org/v.mp4' } : {}),
}));

const IDS = POSTS.map((_, index) => `post-of-container-${index + 1}`);

type Created = { containerId: string; text: string; topicTag?: string; videoUrl?: string; replyToId?: string };

// Holds Meta's side across runs; republishing a published container answers with the same post.
function fakeThreads() {
  const created: Created[] = [];
  const published = new Map<string, string>();
  const publishCalls: string[] = [];
  const recordedAtPublish: (ThreadEntry | undefined)[] = [];
  const fail: { create?: string; wait?: string; lose?: string; refuse?: string } = {};

  const create = async (params: Partial<Omit<Created, 'containerId'>>): Promise<string> => {
    if (params.text === fail.create) throw new Error('create failed');
    const containerId = `container-${created.length + 1}`;
    const { text = '', topicTag, videoUrl, replyToId } = params;
    created.push({ containerId, text, topicTag, videoUrl, replyToId });
    return containerId;
  };
  const textOf = (id: string): string | undefined => created.find((c) => c.containerId === id)?.text;

  return {
    created,
    published,
    publishCalls,
    recordedAtPublish,
    fail,
    deps: (statePath: string): PublishThreadDeps => ({
      statePath,
      date: DATE,
      list: 'fr',
      userId: 'user',
      accessToken: 'token',
      createVideoContainer: create,
      createTextContainer: create,
      waitForContainer: async ({ containerId }) => {
        if (textOf(containerId) === fail.wait) throw new Error('wait failed');
        return { id: containerId, status: 'FINISHED' };
      },
      publishContainer: async ({ containerId }) => {
        publishCalls.push(containerId);
        const record = await readThreadRecord(statePath, DATE, 'fr');
        recordedAtPublish.push(record?.entries.find((entry) => entry.containerId === containerId));
        if (fail.refuse !== undefined && textOf(containerId) === fail.refuse) throw new Error('publish refused');
        const postId = published.get(containerId) ?? `post-of-${containerId}`;
        published.set(containerId, postId);
        if (fail.lose !== undefined && textOf(containerId) === fail.lose) throw new Error('response lost');
        return postId;
      },
    }),
  };
}

let dir: string;
let path: string;
let threads: ReturnType<typeof fakeThreads>;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'publish-thread-'));
  path = join(dir, 'state.json');
  threads = fakeThreads();
});

afterEach(async () => {
  race.before = null;
  await rm(dir, { recursive: true, force: true });
});

const run = (): Promise<string[]> => publishThread(POSTS, threads.deps(path));

describe('publishThread', () => {
  it('publishes seven posts, each replying to the one before it', async () => {
    await expect(run()).resolves.toEqual(IDS);

    expect(threads.created.map((c) => c.text)).toEqual(POSTS.map((p) => p.text));
    expect(threads.created.map((c) => c.replyToId)).toEqual([undefined, ...IDS.slice(0, 6)]);
    expect(threads.created.map((c) => c.videoUrl)).toEqual([POSTS[0]!.videoUrl, ...Array(6).fill(undefined)]);
    expect(threads.created.every((c) => c.topicTag === 'Tag')).toBe(true);
    expect((await readThreadRecord(path, DATE, 'fr'))?.completedAt).toEqual(expect.any(String));
  });

  it('records each container id before publishing it', async () => {
    await run();

    expect(threads.recordedAtPublish).toEqual(
      POSTS.map((_, index) => ({ index, containerId: `container-${index + 1}`, postId: null })),
    );
  });

  it('resumes at the first post with no post id', async () => {
    for (let index = 0; index < 4; index += 1) {
      await rememberContainer(path, DATE, 'fr', index, `old-${index}`);
      await rememberPost(path, DATE, 'fr', index, `old-post-${index}`);
    }

    const ids = await run();

    expect(threads.created.map((c) => c.text)).toEqual(['post 4', 'post 5', 'post 6']);
    expect(threads.created[0]?.replyToId).toBe('old-post-3');
    expect(threads.publishCalls).toHaveLength(3);
    expect(ids.slice(0, 4)).toEqual(['old-post-0', 'old-post-1', 'old-post-2', 'old-post-3']);
  });

  it.each(POSTS.map((post) => post.text))(
    'republishes a remembered container rather than creating a new one (response to %s lost)',
    async (text) => {
      threads.fail.lose = text;
      await expect(run()).rejects.toThrow('response lost');

      delete threads.fail.lose;
      const ids = await run();

      expect(threads.created.map((c) => c.text)).toEqual(POSTS.map((p) => p.text));
      expect(threads.published.size).toBe(7);
      expect(ids).toEqual(IDS);
    },
  );

  it('does not publish a day and list already complete', async () => {
    await run();

    await expect(run()).rejects.toBeInstanceOf(ThreadAlreadyPublished);

    expect(threads.created).toHaveLength(7);
    expect(threads.publishCalls).toHaveLength(7);
  });

  it('completes a thread whose last post was recorded but not marked complete', async () => {
    for (let index = 0; index < 7; index += 1) {
      await rememberContainer(path, DATE, 'fr', index, `old-${index}`);
      await rememberPost(path, DATE, 'fr', index, `old-post-${index}`);
    }

    await expect(run()).resolves.toHaveLength(7);

    expect(threads.created).toHaveLength(0);
    expect(threads.publishCalls).toHaveLength(0);
    expect((await readThreadRecord(path, DATE, 'fr'))?.completedAt).toEqual(expect.any(String));
  });

  it('stops at the first reply that fails and leaves the rest unrecorded', async () => {
    threads.fail.refuse = 'post 2';

    await expect(run()).rejects.toThrow('publish refused');

    const record = await readThreadRecord(path, DATE, 'fr');
    expect(record?.entries.map((entry) => entry.postId)).toEqual([IDS[0], IDS[1], null]);
    expect(record?.completedAt).toBeNull();
    expect(threads.created).toHaveLength(3);
  });

  it.each(['create', 'wait'] as const)(
    'remembers nothing for a container that fails at %s, and makes a fresh one next run',
    async (step) => {
      threads.fail[step] = 'post 0';
      await expect(run()).rejects.toThrow(`${step} failed`);
      await expect(readThreadRecord(path, DATE, 'fr')).resolves.toBeNull();

      delete threads.fail[step];
      await expect(run()).resolves.toHaveLength(7);
      expect(threads.published.size).toBe(7);
    },
  );

  it('does not let two runs interleave', async () => {
    const results = await Promise.allSettled([run(), run()]);

    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(results.find((r) => r.status === 'rejected')?.reason).toBeInstanceOf(ThreadLocked);
    expect(threads.published.size).toBe(7);
  });

  const minutesAgo = (minutes: number): Date => new Date(Date.now() - minutes * 60_000);
  const lockHeldSince = (at: Date): string => JSON.stringify({ pid: 4242, acquiredAt: at.toISOString() });

  it('respects a fresh lock, and leaves it in place', async () => {
    const lock = lockHeldSince(minutesAgo(59));
    await writeFile(`${path}.lock`, lock);

    await expect(run()).rejects.toBeInstanceOf(ThreadLocked);

    expect(threads.created).toHaveLength(0);
    await expect(readFile(`${path}.lock`, 'utf8')).resolves.toBe(lock);
    await expect(readdir(dir)).resolves.toEqual(['state.json.lock']);
  });

  it('reclaims a stale lock and says whose it was', async () => {
    const warn = vi.spyOn(logger, 'warn');
    await writeFile(`${path}.lock`, lockHeldSince(minutesAgo(61)));

    await expect(run()).resolves.toEqual(IDS);

    expect(warn).toHaveBeenCalledWith({ holderPid: 4242, ageMinutes: 61 }, expect.stringContaining('reclaim'));
    await expect(readdir(dir)).resolves.toEqual(['state.json']);
  });

  it('lets only one of two runs reclaim the same stale lock', async () => {
    await writeFile(`${path}.lock`, lockHeldSince(minutesAgo(61)));

    const results = await Promise.allSettled([run(), run()]);

    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(results.find((r) => r.status === 'rejected')?.reason).toBeInstanceOf(ThreadLocked);
    expect(threads.created).toHaveLength(7);
    await expect(readdir(dir)).resolves.toEqual(['state.json']);
  });

  it.each([
    ['fresh', 0, 'rejected'],
    ['stale', 61, 'fulfilled'],
  ])('ages a %s lock it cannot read by its file time', async (_, minutes, status) => {
    await writeFile(`${path}.lock`, '');
    await utimes(`${path}.lock`, minutesAgo(minutes), minutesAgo(minutes));

    const [result] = await Promise.allSettled([run()]);

    expect(result?.status).toBe(status);
  });

  it('clears a reclaim that was itself abandoned, so the next run can proceed', async () => {
    const lock = lockHeldSince(minutesAgo(180));
    const claim = `${path}.lock.reclaim-${createHash('sha256').update(lock).digest('hex').slice(0, 12)}`;
    await writeFile(`${path}.lock`, lock);
    await writeFile(claim, 'abandoned');
    await utimes(claim, minutesAgo(120), minutesAgo(120));

    await expect(run()).rejects.toBeInstanceOf(ThreadLocked);
    await expect(run()).resolves.toEqual(IDS);
  });

  it('stops before publishing once its lock has been reclaimed, and leaves the new one', async () => {
    const deps = threads.deps(path);
    const taken = lockHeldSince(new Date());

    await expect(publishThread(POSTS, {
      ...deps,
      waitForContainer: async (params) => {
        await writeFile(`${path}.lock`, taken);
        return deps.waitForContainer(params);
      },
    })).rejects.toBeInstanceOf(ThreadLocked);

    expect(threads.publishCalls).toHaveLength(0);
    await expect(readThreadRecord(path, DATE, 'fr')).resolves.toBeNull();
    await expect(readFile(`${path}.lock`, 'utf8')).resolves.toBe(taken);
  });

  it('does not publish a second remembered container once its lock has been reclaimed', async () => {
    await rememberContainer(path, DATE, 'fr', 0, 'old-0');
    await rememberContainer(path, DATE, 'fr', 1, 'old-1');
    const deps = threads.deps(path);

    await expect(publishThread(POSTS, {
      ...deps,
      publishContainer: async (params) => {
        await writeFile(`${path}.lock`, lockHeldSince(new Date()));
        return deps.publishContainer(params);
      },
    })).rejects.toBeInstanceOf(ThreadLocked);

    expect(threads.publishCalls).toEqual(['old-0']);
  });

  const claimOf = (lock: string): string =>
    `${path}.lock.reclaim-${createHash('sha256').update(lock).digest('hex').slice(0, 12)}`;

  it('gives up a reclaim when the lock changed after it was read', async () => {
    await writeFile(`${path}.lock`, lockHeldSince(minutesAgo(61)));
    const taken = lockHeldSince(new Date());
    race.before = async (op, target) => {
      if (op !== 'writeFile' || !target.includes('.reclaim-')) return;
      race.before = null;
      await writeFile(`${path}.lock`, taken);
    };

    await expect(run()).rejects.toBeInstanceOf(ThreadLocked);

    expect(threads.created).toHaveLength(0);
    await expect(readFile(`${path}.lock`, 'utf8')).resolves.toBe(taken);
    await expect(readdir(dir)).resolves.toEqual(['state.json.lock']);
  });

  it.each([
    ['the other claim is renamed before it is aged', 'stat', 0],
    ['an abandoned claim is cleared by another run first', 'unlink', 120],
  ] as const)('reports a run as locked out when %s', async (_, op, claimAge) => {
    const lock = lockHeldSince(minutesAgo(180));
    await writeFile(`${path}.lock`, lock);
    await writeFile(claimOf(lock), 'theirs');
    await utimes(claimOf(lock), minutesAgo(claimAge), minutesAgo(claimAge));
    race.before = async (seen, target) => {
      if (seen !== op || target !== claimOf(lock)) return;
      race.before = null;
      await rm(target);
    };

    await expect(run()).rejects.toBeInstanceOf(ThreadLocked);

    expect(threads.created).toHaveLength(0);
  });

  it('reports a run as locked out when an unreadable lock is released before it is aged', async () => {
    await writeFile(`${path}.lock`, '');
    race.before = async (op, target) => {
      if (op !== 'stat') return;
      race.before = null;
      await rm(target);
    };

    await expect(run()).rejects.toBeInstanceOf(ThreadLocked);
  });

  it('refuses a thread with no posts, and records nothing', async () => {
    await expect(publishThread([], threads.deps(path))).rejects.toBeInstanceOf(InvalidThread);

    await expect(readdir(dir)).resolves.toEqual([]);
  });

  it('refuses a video below the root before publishing anything', async () => {
    const posts = POSTS.map((post, index) => (index === 3 ? { ...post, videoUrl: POSTS[0]!.videoUrl } : post));

    await expect(publishThread(posts, threads.deps(path))).rejects.toBeInstanceOf(InvalidThread);

    expect(threads.created).toHaveLength(0);
    expect(threads.publishCalls).toHaveLength(0);
  });

  it('releases its lock when a run fails', async () => {
    threads.fail.refuse = 'post 0';
    await expect(run()).rejects.toThrow('publish refused');

    await expect(readdir(dir)).resolves.toEqual(['state.json']);
  });
});
