import { readFile, writeFile, rename, chmod, unlink } from 'node:fs/promises';
import { linkTarget } from '@revue-de-presse/social-shared/linkTarget';
import type { TokenFile } from './types.ts';

export class TokenFileError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'TokenFileError';
  }
}

export async function readTokenFile(path: string): Promise<TokenFile | null> {
  let raw: string;
  try {
    raw = await readFile(path, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw new TokenFileError(`Cannot read ${path}`, err);
  }
  try {
    return JSON.parse(raw) as TokenFile;
  } catch (err) {
    throw new TokenFileError(`Malformed JSON in ${path}`, err);
  }
}

let writeSeq = 0;

// The temp name is unique per call: the two scheduled runs (one per publisher
// list) share this directory and start together, and a shared `${path}.tmp`
// let one rename the other's file away mid-write — `ENOENT: chmod` on
// 2026-12-06, which killed the coop-medias run before it posted. The pid
// separates the processes, the counter separates calls within one. Which write
// lands last is the lock's business, not this function's.
export async function writeTokenFile(path: string, token: TokenFile): Promise<void> {
  await writeSecretFile(await linkTarget(path), JSON.stringify(token, null, 2));
}

/** Puts a secret in place in one move, readable by its owner alone. */
export async function writeSecretFile(path: string, content: string): Promise<void> {
  const tmp = `${path}.tmp.${process.pid}.${++writeSeq}`;
  try {
    await writeFile(tmp, content, { mode: 0o600, flag: 'wx' });
    await chmod(tmp, 0o600);
    await rename(tmp, path);
  } catch (err) {
    await unlink(tmp).catch(() => {});
    throw err;
  }
}
