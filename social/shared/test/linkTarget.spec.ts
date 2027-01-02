import { mkdtemp, readFile, realpath, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { linkTarget } from '../src/linkTarget.ts';

describe('linkTarget', () => {
  let directory: string;
  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'link-target-')));
  });
  afterEach(() => rm(directory, { recursive: true, force: true }));

  it('names the file itself, present or still to be written', async () => {
    const path = join(directory, 'settings');
    expect(await linkTarget(path)).toBe(path);
    await writeFile(path, 'here');
    expect(await linkTarget(path)).toBe(path);
  });

  it('names the file a link leads to, so that replacing it keeps the link', async () => {
    const kept = join(directory, 'kept');
    const link = join(directory, 'link');
    await writeFile(kept, 'old');
    await symlink(kept, link);

    const target = await linkTarget(link);
    await writeFile(`${target}.tmp`, 'new');
    await rename(`${target}.tmp`, target);

    expect(target).toBe(kept);
    expect(await readFile(link, 'utf8')).toBe('new');
    expect(await realpath(link)).toBe(kept);
  });

  it('refuses a link that leads nowhere rather than writing in its place', async () => {
    const link = join(directory, 'link');
    await symlink(join(directory, 'absent'), link);
    await expect(linkTarget(link)).rejects.toThrow('ENOENT');
  });
});
