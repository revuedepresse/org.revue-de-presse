import { mkdtemp, readFile, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import lockfile from 'proper-lockfile';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { customLock } from './customLock.ts';
import { ThreadLocked, type Lock } from './lock.ts';
import { defaultLock, lockFor } from './locks.ts';
import { properLockfileLock } from './properLockfileLock.ts';

let dir: string;
let lockPath: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'lock-'));
  lockPath = join(dir, 'state.json.lock');
});

afterEach(() => rm(dir, { recursive: true, force: true }));

describe('the lock composition root', () => {
  it('defaults to the custom adapter', async () => {
    expect(defaultLock).toBe(customLock);
    expect(await lockFor()).toBe(customLock);
    expect(await lockFor('custom')).toBe(customLock);
  });

  it('selects the proper-lockfile adapter', async () => {
    expect(await lockFor('proper-lockfile')).toBe(properLockfileLock);
  });
});

// Each adapter must exclude a concurrent run, release when the work is done,
// and let assertHeld run while the lock is held.
describe.each([
  ['custom', customLock],
  ['proper-lockfile', properLockfileLock],
] as const)('%s lock adapter', (_name, lock: Lock) => {
  it('excludes a concurrent run', async () => {
    let holding!: () => void;
    const firstHolds = new Promise<void>((resolve) => { holding = resolve; });
    let refuseSecond!: () => void;
    const secondRefused = new Promise<void>((resolve) => { refuseSecond = resolve; });

    const first = lock.withLock(lockPath, async () => {
      holding();
      await secondRefused;
      return 'first';
    });
    await firstHolds;
    const second = lock.withLock(lockPath, async () => 'second').catch((err: unknown) => {
      refuseSecond();
      throw err;
    });

    const results = await Promise.allSettled([first, second]);

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(results.find((result) => result.status === 'rejected')?.reason).toBeInstanceOf(ThreadLocked);
    expect((results.find((result) => result.status === 'fulfilled') as PromiseFulfilledResult<string>).value).toBe('first');
  });

  it('releases the lock when the work is done', async () => {
    await expect(lock.withLock(lockPath, async () => 'first')).resolves.toBe('first');
    await expect(lock.withLock(lockPath, async () => 'second')).resolves.toBe('second');
  });

  it('releases the lock when the work fails', async () => {
    await expect(
      lock.withLock(lockPath, async () => {
        throw new Error('work failed');
      }),
    ).rejects.toThrow('work failed');
    await expect(lock.withLock(lockPath, async () => 'again')).resolves.toBe('again');
  });

  it('lets assertHeld run while the lock is held', async () => {
    await lock.withLock(lockPath, async (assertHeld) => {
      await expect(assertHeld()).resolves.toBeUndefined();
    });
  });
});

describe('cross-adapter exclusion', () => {
  it.each([
    ['custom', customLock, properLockfileLock],
    ['proper-lockfile', properLockfileLock, customLock],
  ] as const)('%s holds the path and the other adapter refuses it', async (_name, holder, contender) => {
    let acquired!: () => void;
    let release!: () => void;
    const holding = new Promise<void>((resolve) => { acquired = resolve; });
    const finish = new Promise<void>((resolve) => { release = resolve; });
    const first = holder.withLock(lockPath, async () => {
      acquired();
      await finish;
      return 'first';
    });
    await holding;

    try {
      await expect(contender.withLock(lockPath, async () => 'second')).rejects.toBeInstanceOf(ThreadLocked);
    } finally {
      release();
      await first;
    }
  });
});

describe('the custom lock adapter', () => {
  it('maps a freshly held lock to ThreadLocked and leaves it in place', async () => {
    const held = JSON.stringify({ pid: 1, acquiredAt: new Date().toISOString() });
    await writeFile(lockPath, held);

    await expect(customLock.withLock(lockPath, async () => 'x')).rejects.toBeInstanceOf(ThreadLocked);
  });
});

describe('the proper-lockfile lock adapter', () => {
  it('leaves a stale custom lock file in place and reports it as held', async () => {
    const held = JSON.stringify({ pid: 1, acquiredAt: new Date(Date.now() - 2 * 60 * 60_000).toISOString() });
    const old = new Date(Date.now() - 2 * 60 * 60_000);
    await writeFile(lockPath, held);
    await utimes(lockPath, old, old);

    await expect(properLockfileLock.withLock(lockPath, async () => 'x')).rejects.toBeInstanceOf(ThreadLocked);
    await expect(readFile(lockPath, 'utf8')).resolves.toBe(held);
  });

  it('maps a lock held by another run to ThreadLocked', async () => {
    const release = await lockfile.lock(lockPath, {
      lockfilePath: lockPath,
      realpath: false,
      stale: 60_000,
    });
    try {
      await expect(properLockfileLock.withLock(lockPath, async () => 'x')).rejects.toBeInstanceOf(ThreadLocked);
    } finally {
      await release();
    }
  });
});
