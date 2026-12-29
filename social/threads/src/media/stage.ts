import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PublisherList } from '@revue-de-presse/social-shared/sidecar';

export class StagingError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'StagingError';
  }
}

// Deterministic on purpose: a same-day retry must reference the same URL.
export function stagedNameFor(date: string, list: PublisherList): string {
  return `${list}-${date}.mp4`;
}

export function stagedUrlFor(baseUrl: string, date: string, list: PublisherList): string {
  return `${baseUrl.replace(/\/+$/, '')}/${stagedNameFor(date, list)}`;
}

export async function stageVideo(
  mp4Path: string,
  mediaDir: string,
  date: string,
  list: PublisherList,
): Promise<{ path: string; staged: boolean }> {
  let bytes: Buffer;
  try {
    bytes = await readFile(mp4Path);
  } catch (err) {
    throw new StagingError(`no render to stage at ${mp4Path}`, err);
  }

  await mkdir(mediaDir, { recursive: true });
  const path = join(mediaDir, stagedNameFor(date, list));

  if (await digestOf(path) === sha256(bytes)) {
    return { path, staged: false };
  }

  // Unique temporary name in the same directory: same filesystem for rename, and two runs never share a temporary file.
  const tmp = join(mediaDir, `.${stagedNameFor(date, list)}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`);
  await writeFile(tmp, bytes);
  await rename(tmp, path);

  return { path, staged: true };
}

export async function sweepStaged(mediaDir: string, keepDays: number, now: Date = new Date()): Promise<string[]> {
  let names: string[];
  try {
    names = await readdir(mediaDir);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }

  const cutoff = now.getTime() - keepDays * 86_400_000;
  const removed: string[] = [];
  for (const name of names) {
    if (!name.endsWith('.mp4')) continue;
    const path = join(mediaDir, name);
    const { mtimeMs } = await stat(path);
    if (mtimeMs < cutoff) {
      await unlink(path);
      removed.push(path);
    }
  }

  return removed;
}

function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

async function digestOf(path: string): Promise<string | null> {
  try {
    return sha256(await readFile(path));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}
