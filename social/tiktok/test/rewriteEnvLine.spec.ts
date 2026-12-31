import { describe, expect, it, beforeEach } from 'vitest';
import {
  chmodSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rewriteEnvLine } from '../src/tiktok/rewriteEnvLine.ts';

describe('rewriteEnvLine', () => {
  let dir: string;
  let path: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'rewrite-env-'));
    path = join(dir, '.env.local');
  });

  it('replaces an existing key in place, preserving surrounding lines', async () => {
    writeFileSync(path, [
      'TIKTOK_CLIENT_KEY=ck',
      'TIKTOK_REFRESH_TOKEN=old',
      'PUBLISH_MODE=inbox',
    ].join('\n') + '\n');

    await rewriteEnvLine(path, 'TIKTOK_REFRESH_TOKEN', 'new');

    expect(readFileSync(path, 'utf-8')).toBe([
      'TIKTOK_CLIENT_KEY=ck',
      'TIKTOK_REFRESH_TOKEN=new',
      'PUBLISH_MODE=inbox',
    ].join('\n') + '\n');
  });

  it('appends the key if missing, preserving trailing newline', async () => {
    writeFileSync(path, 'TIKTOK_CLIENT_KEY=ck\n');
    await rewriteEnvLine(path, 'TIKTOK_REFRESH_TOKEN', 'new');
    expect(readFileSync(path, 'utf-8')).toBe('TIKTOK_CLIENT_KEY=ck\nTIKTOK_REFRESH_TOKEN=new\n');
  });

  it('appends a leading newline if the file has none', async () => {
    writeFileSync(path, 'TIKTOK_CLIENT_KEY=ck');
    await rewriteEnvLine(path, 'TIKTOK_REFRESH_TOKEN', 'new');
    expect(readFileSync(path, 'utf-8')).toBe('TIKTOK_CLIENT_KEY=ck\nTIKTOK_REFRESH_TOKEN=new\n');
  });

  it('creates the file if missing', async () => {
    rmSync(path, { force: true });
    await rewriteEnvLine(path, 'TIKTOK_REFRESH_TOKEN', 'new');
    expect(readFileSync(path, 'utf-8')).toBe('TIKTOK_REFRESH_TOKEN=new\n');
  });

  it('keeps the mode the file already had', async () => {
    writeFileSync(path, 'TIKTOK_REFRESH_TOKEN=old\n');
    chmodSync(path, 0o600);

    await rewriteEnvLine(path, 'TIKTOK_REFRESH_TOKEN', 'new');

    expect(statSync(path).mode & 0o777).toBe(0o600);
  });

  it('creates a missing file readable by its owner alone', async () => {
    rmSync(path, { force: true });

    await rewriteEnvLine(path, 'TIKTOK_REFRESH_TOKEN', 'new');

    expect(statSync(path).mode & 0o777).toBe(0o600);
  });

  it('leaves no temporary file behind', async () => {
    writeFileSync(path, 'TIKTOK_REFRESH_TOKEN=old\n');

    await rewriteEnvLine(path, 'TIKTOK_REFRESH_TOKEN', 'new');

    expect(() => statSync(`${path}.tmp`)).toThrow();
  });

  it('tightens a file others could read', async () => {
    writeFileSync(path, 'TIKTOK_REFRESH_TOKEN=old\n');
    chmodSync(path, 0o644);

    await rewriteEnvLine(path, 'TIKTOK_REFRESH_TOKEN', 'new');

    expect(statSync(path).mode & 0o777).toBe(0o600);
  });

  it('writes through no file somebody left in its way', async () => {
    const elsewhere = join(dir, 'elsewhere');
    writeFileSync(elsewhere, 'untouched');
    symlinkSync(elsewhere, `${path}.tmp`);
    writeFileSync(path, 'TIKTOK_REFRESH_TOKEN=old\n');

    await rewriteEnvLine(path, 'TIKTOK_REFRESH_TOKEN', 'new');

    expect(readFileSync(elsewhere, 'utf-8')).toBe('untouched');
    expect(readFileSync(path, 'utf-8')).toBe('TIKTOK_REFRESH_TOKEN=new\n');
    expect(readdirSync(dir)).toHaveLength(3);
  });

  it('keeps a value that reads like a replacement pattern', async () => {
    writeFileSync(path, 'TIKTOK_REFRESH_TOKEN=old\n');

    await rewriteEnvLine(path, 'TIKTOK_REFRESH_TOKEN', "a$&b$'c");

    expect(readFileSync(path, 'utf-8')).toBe("TIKTOK_REFRESH_TOKEN=a$&b$'c\n");
  });

  it('safely handles regex-significant characters in the key', async () => {
    writeFileSync(path, 'A.B=1\n');
    await rewriteEnvLine(path, 'A.B', '2');
    expect(readFileSync(path, 'utf-8')).toBe('A.B=2\n');
  });
});
