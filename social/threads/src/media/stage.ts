import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PUBLISHER_LISTS, type PublisherList } from '@revue-de-presse/social-shared/sidecar';

export class StagingError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'StagingError';
  }
}

// Deterministic: a same-day retry references the same URL.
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
    throw new StagingError(`no render to stage at ${mp4Path}`, { cause: err });
  }

  await mkdir(mediaDir, { recursive: true });
  const path = join(mediaDir, stagedNameFor(date, list));

  if (await digestOf(path) === sha256(bytes)) {
    return { path, staged: false };
  }

  const tmp = join(mediaDir, `.${stagedNameFor(date, list)}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`);
  try {
    await writeFile(tmp, bytes);
    await rename(tmp, path);
  } catch (err) {
    await unlink(tmp).catch(() => undefined);
    throw err;
  }

  return { path, staged: true };
}

const LISTS = PUBLISHER_LISTS.join('|');
// A staged name, and the temporary name a crashed run can leave beside it, both carry their day.
const STAGED = new RegExp(`^(?:${LISTS})-(\\d{4}-\\d{2}-\\d{2})\\.mp4$`);
const TEMPORARY = new RegExp(`^\\.(?:${LISTS})-(\\d{4}-\\d{2}-\\d{2})\\.mp4\\.\\d+\\.[0-9a-f]{12}\\.tmp$`);

// The day is read from the name, never from the file.
function dayOf(name: string): number | null {
  const match = STAGED.exec(name) ?? TEMPORARY.exec(name);
  if (match === null) return null;
  const day = Date.parse(`${match[1]}T00:00:00Z`);
  if (Number.isNaN(day) || new Date(day).toISOString().slice(0, 10) !== match[1]) return null;
  return day;
}

export async function sweepStaged(mediaDir: string, keepDays: number, now: Date = new Date()): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(mediaDir, { withFileTypes: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }

  const cutoff = now.getTime() - keepDays * 86_400_000;
  const removed: string[] = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const day = dayOf(entry.name);
    // Anything that does not parse as one of ours is not ours to delete.
    if (day === null || day >= cutoff) continue;
    const path = join(mediaDir, entry.name);
    await unlink(path);
    removed.push(path);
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
