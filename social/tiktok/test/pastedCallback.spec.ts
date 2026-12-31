import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '..', '..', '..');

// A pnpm that writes down what it was given, in place of the real one.
const STUB = `#!/bin/sh
printf '%s\\n' "$TIKTOK_CALLBACK_URL$THREADS_CALLBACK_URL" > "$SAID_AT"
`;

describe('a callback address pasted into make', () => {
  let dir: string;
  let env: NodeJS.ProcessEnv;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'pasted-'));
    writeFileSync(join(dir, 'pnpm'), STUB);
    chmodSync(join(dir, 'pnpm'), 0o755);
    env = { PATH: `${dir}:${process.env.PATH}`, HOME: process.env.HOME, SAID_AT: join(dir, 'said') };
  });

  const paths: [string, string[], string][] = [
    ['the TikTok bootstrap', ['-C', 'social/tiktok', 'bootstrap-complete'], 'CALLBACK_URL'],
    ['the TikTok bootstrap from the root', ['tiktok-bootstrap-complete'], 'CALLBACK_URL'],
    ['the Threads bootstrap', ['-C', 'social/threads', 'bootstrap-complete'], 'CALLBACK'],
  ];

  const ORDINARY = 'https://api.example.org/callback?code=abc%2A1&scopes=a,b&state=xyz';

  it.each(paths)('reaches %s as it was pasted', (_name, target, variable) => {
    execFileSync('make', [...target, `${variable}=${ORDINARY}`], { cwd: ROOT, env, stdio: 'pipe' });
    expect(readFileSync(join(dir, 'said'), 'utf8').trim()).toBe(ORDINARY);
  });

  it.each(paths)('reaches %s from the environment too', (_name, target, variable) => {
    execFileSync('make', target, { cwd: ROOT, env: { ...env, [variable]: ORDINARY }, stdio: 'pipe' });
    expect(readFileSync(join(dir, 'said'), 'utf8').trim()).toBe(ORDINARY);
  });

  it.each(paths)('runs nothing on its way to %s', (_name, target, variable) => {
    for (const planted of [
      `https://x.example/?code=1'; touch ${dir}/owned; '`,
      `https://x.example/?code=$(shell touch ${dir}/owned)`,
      `https://x.example/?code="\`touch ${dir}/owned\`"`,
      `https://x.example/?code=$$(touch ${dir}/owned)`,
    ]) {
      try {
        execFileSync('make', [...target, `${variable}=${planted}`], { cwd: ROOT, env, stdio: 'pipe' });
      } catch {
        // Refusing it is as good as carrying it safely.
      }
      expect(existsSync(join(dir, 'owned')), planted).toBe(false);
    }
  });
});
