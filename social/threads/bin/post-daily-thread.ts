#!/usr/bin/env tsx
import { config as dotenvConfig } from 'dotenv';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLogger } from '@revue-de-presse/social-shared/logger';
import { createRevueDePresseClient } from '@revue-de-presse/social-shared/revueDePresseClient';

import { loadEnv, type Env } from '../src/env.ts';
import { EXIT, postDailyThread } from '../src/thread/postDailyThread.ts';
import { lockFor } from '../src/thread/locks.ts';
import { stateStoreFor } from '../src/thread/stateStores.ts';
import { refresh } from '../src/threads/oauth.ts';
import {
  createTextContainer,
  createVideoContainer,
  publishContainer,
  waitForContainer,
} from '../src/threads/publish.ts';
import { rewriteEnvLine } from '../src/threads/rewriteEnvLine.ts';

const HERE = resolve(fileURLToPath(import.meta.url), '..', '..');
const ENV_PATH = resolve(HERE, '.env.local');

async function main(): Promise<number> {
  dotenvConfig({ path: ENV_PATH, quiet: true });

  let env: Env;
  try {
    env = loadEnv(process.env, { moduleDir: HERE });
  } catch (err) {
    process.stderr.write(`${(err as Error).message}\n`);

    return EXIT.CONFIG;
  }

  const client = createRevueDePresseClient({ baseUrl: env.apiBaseUrl, clientSecret: env.apiClientSecret });
  const [lock, stateStore] = await Promise.all([
    lockFor(env.lockAdapter),
    stateStoreFor(env.stateStoreAdapter),
  ]);

  return postDailyThread(env, {
    fetch,
    fetchVettedAccounts: client.fetchVettedAccounts,
    refreshToken: async (accessToken) => {
      const { access_token } = await refresh(accessToken);
      await rewriteEnvLine(ENV_PATH, 'THREADS_ACCESS_TOKEN', access_token);

      return access_token;
    },
    createVideoContainer,
    createTextContainer,
    waitForContainer,
    publishContainer,
    lock,
    stateStore,
    write: (text) => process.stdout.write(text),
    log: createLogger({ level: env.logLevel }),
  });
}

main().then(
  (code) => { process.exitCode = code; },
  (err: unknown) => {
    process.stderr.write(`${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`);
    process.exitCode = EXIT.FAILED;
  },
);
