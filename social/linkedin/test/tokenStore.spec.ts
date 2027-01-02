import { describe, expect, it, beforeEach } from 'vitest';
import { mkdtempSync, statSync, writeFileSync, readFileSync, accessSync, constants, realpathSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readTokenFile, writeSecretFile, writeTokenFile, TokenFileError } from '../src/tokenStore.ts';
import type { TokenFile } from '../src/types.ts';

let dir: string;
let path: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'rdp-linkedin-token-'));
  path = join(dir, 'token.json');
});

const SAMPLE: TokenFile = {
  access_token: 'a',
  access_token_expires_at: 1716300000000,
  refresh_token: 'r',
  refresh_token_expires_at: 1747836000000,
  rotated_at: 1716200000000,
};

describe('tokenStore', () => {
  it('round-trips a write then read', async () => {
    await writeTokenFile(path, SAMPLE);
    const read = await readTokenFile(path);
    expect(read).toEqual(SAMPLE);
  });

  it('writes the file with mode 0600', async () => {
    await writeTokenFile(path, SAMPLE);
    const mode = statSync(path).mode & 0o777;
    expect(mode).toBe(0o600);
  });

  it('writes to the file a link names, and keeps the link', async () => {
    const kept = join(realpathSync(dir), 'kept.json');
    writeFileSync(kept, '{}');
    symlinkSync(kept, path);

    await writeTokenFile(path, SAMPLE);

    expect(realpathSync(path)).toBe(kept);
    expect(await readTokenFile(path)).toEqual(SAMPLE);
  });

  it('returns null for a missing file', async () => {
    const read = await readTokenFile(join(dir, 'does-not-exist.json'));
    expect(read).toBeNull();
  });

  it('throws TokenFileError on malformed JSON', async () => {
    writeFileSync(path, 'not json{');
    await expect(readTokenFile(path)).rejects.toBeInstanceOf(TokenFileError);
  });

  it('writes atomically via .tmp + rename (no .tmp left behind)', async () => {
    await writeTokenFile(path, SAMPLE);
    expect(() => accessSync(`${path}.tmp`, constants.F_OK)).toThrow();
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual(SAMPLE);
  });

  // The two scheduled runs (one per list) start together in the same
  // directory. On 2026-12-06 one renamed the shared `.tmp` away between the
  // other's writeFile and its chmod, and the coop-medias run died with
  // `ENOENT: chmod './.linkedin-token.json.tmp'` before it had posted.
  it('survives concurrent writers sharing the directory', async () => {
    const writes = Array.from({ length: 50 }, (_, i) =>
      writeTokenFile(path, { ...SAMPLE, rotated_at: SAMPLE.rotated_at + i }),
    );
    await expect(Promise.all(writes)).resolves.toBeDefined();

    const read = await readTokenFile(path);
    expect(read?.access_token).toBe('a');
  });

  it('writes a rotated token for its owner alone, over a file others could read', async () => {
    const rotated = join(dir, 'rotated');
    writeFileSync(rotated, 'old', { mode: 0o644 });

    await writeSecretFile(rotated, 'new');

    expect(readFileSync(rotated, 'utf8')).toBe('new');
    expect(statSync(rotated).mode & 0o777).toBe(0o600);
  });

  it('replaces a link left at the rotated token’s place rather than writing through it', async () => {
    const elsewhere = join(dir, 'elsewhere');
    const rotated = join(dir, 'rotated');
    writeFileSync(elsewhere, 'untouched');
    symlinkSync(elsewhere, rotated);

    await writeSecretFile(rotated, 'new');

    expect(readFileSync(elsewhere, 'utf8')).toBe('untouched');
    expect(readFileSync(rotated, 'utf8')).toBe('new');
  });
});
