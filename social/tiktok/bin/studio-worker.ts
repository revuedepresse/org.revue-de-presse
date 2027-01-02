#!/usr/bin/env tsx
import { config as dotenvConfig } from 'dotenv';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLogger } from '@revue-de-presse/social-shared/logger';
import { dailyRunIsOn } from '../src/studio/dailyRun.ts';
import { jobsOf } from '../src/studio/jobs.ts';
import { renderStudio } from '../src/studio/renderStudio.ts';
import { work } from '../src/studio/work.ts';

const HERE = resolve(fileURLToPath(import.meta.url), '..', '..');
// Its own file: the publisher's holds a key that opens the whole API.
dotenvConfig({ path: resolve(HERE, '.env.studio.local'), quiet: true });

const workerKey = process.env.STUDIO_WORKER_KEY;
if (!workerKey) {
  process.stderr.write('STUDIO_WORKER_KEY required\n');
  process.exit(2);
}

const logger = createLogger({ pretty: process.stdout.isTTY, colorize: false });

work({
  jobs: jobsOf({ baseUrl: process.env.API_BASE_URL || 'https://api.revue-de-presse.org', workerKey }),
  render: renderStudio,
  mayGoOn: async () => !(await dailyRunIsOn(resolve(HERE, 'out'))),
  logger,
}).then(
  (failed) => { process.exitCode = failed === 0 ? 0 : 1; },
  (err) => {
    logger.error({ err }, 'studio worker');
    process.exitCode = 1;
  },
);
