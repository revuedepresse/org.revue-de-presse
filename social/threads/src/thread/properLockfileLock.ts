import lockfile from 'proper-lockfile';

import { ThreadLocked, type Lock } from './lock.ts';

const codeOf = (err: unknown): unknown =>
  typeof err === 'object' && err !== null && 'code' in err ? err.code : undefined;

export const properLockfileLock: Lock = {
  async withLock<T>(lockPath: string, work: (assertHeld: () => Promise<void>) => Promise<T>): Promise<T> {
    let compromised = false;
    let release: () => Promise<void>;
    try {
      release = await lockfile.lock(lockPath, {
        lockfilePath: lockPath,
        realpath: false,
        stale: 60 * 60_000,
        onCompromised: () => {
          compromised = true;
        },
      });
    } catch (err) {
      if (codeOf(err) === 'ELOCKED' || codeOf(err) === 'ENOTDIR') throw new ThreadLocked(lockPath);
      throw err;
    }

    try {
      const result = await work(async () => {
        if (compromised) throw new ThreadLocked(lockPath);
      });
      if (compromised) throw new ThreadLocked(lockPath);
      return result;
    } finally {
      // A compromised lock is already gone; releasing it again raises ERELEASED.
      await release().catch((err: unknown) => {
        if (codeOf(err) !== 'ERELEASED') throw err;
      });
    }
  },
};
