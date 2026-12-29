import { spawnSync } from 'node:child_process';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const MODULE_DIR = fileURLToPath(new URL('../..', import.meta.url));

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'post-target-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('make post', () => {
  // A stub stands in for pnpm, so the script never runs.
  it('names the script\'s exit code, under make\'s own status 2', async () => {
    await writeFile(join(dir, 'pnpm'), '#!/bin/sh\nexit 8\n');
    await chmod(join(dir, 'pnpm'), 0o755);

    const run = spawnSync('make', ['--no-print-directory', 'post'], {
      cwd: MODULE_DIR,
      env: { PATH: `${dir}${delimiter}${process.env.PATH}` },
      encoding: 'utf8',
    });

    expect(run.stderr).toMatch(/\[(?:.*: )?post\] Error 8/);
    expect(run.status).toBe(2);
  });
});
