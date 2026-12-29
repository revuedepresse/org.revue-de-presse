#!/usr/bin/env tsx
import { config as dotenvConfig } from 'dotenv';
import { stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { fileBaseFor, loadEnv, type Env } from '../src/env.ts';
import { stageVideo } from '../src/media/stage.ts';

/**
 * Stage the day's render and print where it landed, publishing nothing.
 *
 * It exists so a caller that must name the staged file to someone else — the
 * API, to mint a URL for it — gets the name from the module rather than
 * rebuilding it, which is how two answers about the same day appear.
 *
 * Exit codes match the publisher's: 2 the environment, 5 the render, 6 staging.
 */
const HERE = resolve(fileURLToPath(import.meta.url), '..', '..');
const ENV_PATH = resolve(HERE, '.env.local');

async function main(): Promise<number> {
  dotenvConfig({ path: ENV_PATH, quiet: true });

  let env: Env;
  try {
    // A staging run forms no URL, so a base URL it will not use is not required.
    env = loadEnv(
      { ...process.env, THREADS_VIDEO_URL: process.env.THREADS_VIDEO_URL ?? 'https://staging.invalid/placeholder' },
      { moduleDir: HERE },
    );
  } catch (err) {
    process.stderr.write(`${(err as Error).message}\n`);
    return 2;
  }

  const renderPath = join(env.renderDir, `${fileBaseFor(env.date, env.list)}.mp4`);
  try {
    const render = await stat(renderPath);
    if (render.size === 0) {
      process.stderr.write(`the render is empty: ${renderPath}\n`);
      return 5;
    }
  } catch {
    process.stderr.write(`no render for ${env.list} ${env.date}: ${renderPath}\n`);
    return 5;
  }

  try {
    const { path } = await stageVideo(renderPath, env.mediaDir, env.date, env.list);
    process.stdout.write(`${path}\n`);
    return 0;
  } catch (err) {
    process.stderr.write(`${(err as Error).message}\n`);
    return 6;
  }
}

process.exitCode = await main();
