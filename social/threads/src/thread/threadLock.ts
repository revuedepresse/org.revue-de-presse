import { createHash, randomUUID } from 'node:crypto';
import { readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { logger } from '@revue-de-presse/social-shared/logger';
import { ThreadLocked } from './lock.ts';

export { ThreadLocked } from './lock.ts';

// Far longer than a thread takes to publish.
const STALE_AFTER_MS = 60 * 60_000;

const isCode = (err: unknown, code: string): boolean => (err as NodeJS.ErrnoException).code === code;

async function createExclusively(path: string, content: string): Promise<boolean> {
  try {
    await writeFile(path, content, { flag: 'wx' });
    return true;
  } catch (err) {
    if (isCode(err, 'EEXIST')) return false;
    throw err;
  }
}

async function readIfThere(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch (err) {
    if (isCode(err, 'ENOENT')) return null;
    throw err;
  }
}

// Null once another run has moved or removed the file.
async function modifiedAt(path: string): Promise<number | null> {
  try {
    return (await stat(path)).mtimeMs;
  } catch (err) {
    if (isCode(err, 'ENOENT')) return null;
    throw err;
  }
}

async function removeIfThere(path: string): Promise<void> {
  try {
    await unlink(path);
  } catch (err) {
    if (!isCode(err, 'ENOENT')) throw err;
  }
}

// A lock caught between its creation and its write has no content: its file time stands in.
async function holderOf(path: string, content: string): Promise<{ pid: number | null; ageMs: number } | null> {
  let pid: number | null = null;
  let since = Number.NaN;
  try {
    const held = JSON.parse(content) as { pid?: unknown; acquiredAt?: unknown };
    if (typeof held.pid === 'number') pid = held.pid;
    if (typeof held.acquiredAt === 'string') since = Date.parse(held.acquiredAt);
  } catch {
    // Unreadable: aged by its file time.
  }
  if (Number.isNaN(since)) {
    const modified = await modifiedAt(path);
    if (modified === null) return null;
    since = modified;
  }

  return { pid, ageMs: Date.now() - since };
}

// Only one run can claim a given stale lock, so two cannot both replace it.
async function reclaim(lockPath: string, mine: string): Promise<boolean> {
  let stale: string | null;
  try {
    stale = await readIfThere(lockPath);
  } catch (err) {
    // A directory at the lock path is another adapter's held lock.
    if (isCode(err, 'EISDIR')) return false;
    throw err;
  }
  if (stale === null) return createExclusively(lockPath, mine);

  const holder = await holderOf(lockPath, stale);
  if (holder === null || holder.ageMs <= STALE_AFTER_MS) return false;

  const claim = `${lockPath}.reclaim-${createHash('sha256').update(stale).digest('hex').slice(0, 12)}`;
  if (!await createExclusively(claim, mine)) {
    // A run killed while reclaiming leaves its claim: clear it for the next run.
    const claimed = await modifiedAt(claim);
    if (claimed !== null && Date.now() - claimed > STALE_AFTER_MS) await removeIfThere(claim);
    return false;
  }

  if (await readIfThere(lockPath) !== stale) {
    await unlink(claim);
    return false;
  }
  await rename(claim, lockPath);
  logger.warn({ holderPid: holder.pid, ageMinutes: Math.round(holder.ageMs / 60_000) }, 'threadLock: reclaimed a stale lock');

  return true;
}

/** Runs `work` alone. `assertHeld` throws once another run has reclaimed the lock. */
export async function withThreadLock<T>(
  lockPath: string,
  work: (assertHeld: () => Promise<void>) => Promise<T>,
): Promise<T> {
  const mine = JSON.stringify({ pid: process.pid, acquiredAt: new Date().toISOString(), token: randomUUID() });
  if (!await createExclusively(lockPath, mine) && !await reclaim(lockPath, mine)) {
    throw new ThreadLocked(lockPath);
  }

  const held = async (): Promise<boolean> => await readIfThere(lockPath) === mine;
  try {
    return await work(async () => {
      if (!await held()) throw new ThreadLocked(lockPath);
    });
  } finally {
    if (await held()) await unlink(lockPath);
  }
}
