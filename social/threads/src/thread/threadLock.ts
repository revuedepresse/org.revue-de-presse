import { createHash, randomUUID } from 'node:crypto';
import { readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { logger } from '@revue-de-presse/social-shared/logger';

// Far longer than a thread takes to publish.
const STALE_AFTER_MS = 60 * 60_000;

export class ThreadLocked extends Error {
  constructor(lockPath: string) {
    super(`another run holds ${lockPath}`);
    this.name = 'ThreadLocked';
  }
}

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

// A lock caught between its creation and its write has no content: its file time stands in.
async function holderOf(path: string, content: string): Promise<{ pid: number | null; ageMs: number }> {
  let pid: number | null = null;
  let since = Number.NaN;
  try {
    const held = JSON.parse(content) as { pid?: unknown; acquiredAt?: unknown };
    if (typeof held.pid === 'number') pid = held.pid;
    if (typeof held.acquiredAt === 'string') since = Date.parse(held.acquiredAt);
  } catch {
    // Unreadable: aged by its file time.
  }
  if (Number.isNaN(since)) since = (await stat(path)).mtimeMs;

  return { pid, ageMs: Date.now() - since };
}

// Only one run can claim a given stale lock, so two cannot both replace it.
async function reclaim(lockPath: string, mine: string): Promise<boolean> {
  const stale = await readIfThere(lockPath);
  if (stale === null) return createExclusively(lockPath, mine);

  const { pid, ageMs } = await holderOf(lockPath, stale);
  if (ageMs <= STALE_AFTER_MS) return false;

  const claim = `${lockPath}.reclaim-${createHash('sha256').update(stale).digest('hex').slice(0, 12)}`;
  if (!await createExclusively(claim, mine)) {
    // A run killed while reclaiming leaves its claim: clear it for the next run.
    if (Date.now() - (await stat(claim)).mtimeMs > STALE_AFTER_MS) await unlink(claim);
    return false;
  }

  if (await readIfThere(lockPath) !== stale) {
    await unlink(claim);
    return false;
  }
  await rename(claim, lockPath);
  logger.warn({ holderPid: pid, ageMinutes: Math.round(ageMs / 60_000) }, 'threadLock: reclaimed a stale lock');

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
