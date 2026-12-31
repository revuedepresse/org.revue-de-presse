import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** A publisher's file of its own for one test, holding a token to exchange. */
export const tokenFile = (): string => {
  const path = join(mkdtempSync(join(tmpdir(), 'studio-token-')), 'publisher');
  writeFileSync(path, 'TIKTOK_REFRESH_TOKEN=rft.test\n');

  return path;
};
