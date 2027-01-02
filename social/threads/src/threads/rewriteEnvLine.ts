import { randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { linkTarget } from '@revue-de-presse/social-shared/linkTarget';

// The file this rewrites holds credentials, and nothing but the owner has
// any business reading them.
const OWNER_ONLY = 0o600;

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function rewriteEnvLine(
  path: string,
  key: string,
  value: string,
): Promise<void> {
  const current = existsSync(path) ? await readFile(path, 'utf-8') : '';
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${escapeRegex(key)}=.*$`, 'm');

  let next: string;
  if (pattern.test(current)) {
    next = current.replace(pattern, () => line);
  } else if (current.length === 0) {
    next = `${line}\n`;
  } else if (current.endsWith('\n')) {
    next = `${current}${line}\n`;
  } else {
    next = `${current}\n${line}\n`;
  }

  const target = await linkTarget(path);
  const tmp = `${target}.${randomUUID()}.tmp`;
  try {
    await writeFile(tmp, next, { encoding: 'utf-8', mode: OWNER_ONLY, flag: 'wx' });
    await rename(tmp, target);
  } catch (error) {
    await rm(tmp, { force: true });
    throw error;
  }
}
