#!/usr/bin/env node
// Assert that the built server starts with nothing but what was built.
//
// It is copied away from the repository first: where it is written, Node also
// looks in the node_modules of the directories above it, and finds there a
// package the build left out.

import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const nuxtDir = fileURLToPath(new URL('..', import.meta.url));

const { directory, entry } =
  process.env.NITRO_PRESET === 'netlify'
    ? { directory: join(nuxtDir, '.netlify/functions-internal/server'), entry: 'main.mjs' }
    : { directory: join(nuxtDir, '.output/server'), entry: 'index.mjs' };

const away = await mkdtemp(join(await realpath(tmpdir()), 'built-server-'));
try {
  const server = join(away, 'server');
  await cp(directory, server, { recursive: true, verbatimSymlinks: true });

  const address = JSON.stringify(pathToFileURL(join(server, entry)).href);
  const { status, signal, stderr } = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', `await import(${address}); process.exit(0);`],
    {
      cwd: server,
      encoding: 'utf8',
      env: { PATH: process.env.PATH, HOST: '127.0.0.1', PORT: '0' },
      timeout: 60_000,
    },
  );
  if (status !== 0) {
    console.error(`✘ the built server does not start (${signal ?? `exit ${status}`}):\n${stderr}`);
    process.exitCode = 1;
  } else {
    console.log('✓ the built server starts on its own');
  }
} finally {
  await rm(away, { recursive: true, force: true });
}
