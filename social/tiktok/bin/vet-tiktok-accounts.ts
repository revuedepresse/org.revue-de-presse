#!/usr/bin/env -S node --import tsx
import { config as dotenvConfig } from 'dotenv';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnv } from '../src/env.ts';
import { createLogger } from '@revue-de-presse/social-shared/logger';
import { gatherEvidence } from '../src/vetting/gather.ts';
import { proposeVerdict } from '../src/vetting/judge.ts';
import { saveVerdicts } from '../src/vetting/accountStore.ts';
import type { Evidence } from '../src/vetting/evidence.ts';

const CONCURRENCY = 6;
const JUDGE = 'rules/1 over publisher-declared evidence';

const ROSTERS = ['../bluesky/data/us-publishers.json'];

function roster(): string[] {
  const members = new Set<string>();
  for (const path of ROSTERS) {
    const file = JSON.parse(readFileSync(resolve(import.meta.dirname, '..', path), 'utf8')) as {
      members?: string[];
    };
    for (const member of file.members ?? []) members.add(member);
  }
  return [...members];
}

async function main(): Promise<number> {
  dotenvConfig({ path: resolve(import.meta.dirname, '..', '.env.local') });
  const env = loadEnv();
  const logger = createLogger({ level: env.LOG_LEVEL, pretty: process.stdout.isTTY, colorize: false });
  const handles = roster();
  const queue = [...handles];
  const gathered: Evidence[] = [];

  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (;;) {
        const handle = queue.shift();
        if (handle === undefined) return;
        gathered.push(await gatherEvidence(handle));
      }
    }),
  );

  const proposals = gathered.map((evidence) => ({ evidence, proposal: proposeVerdict(evidence) }));
  const undecided = proposals.filter(({ proposal }) => proposal.needsJudgement);
  for (const { proposal } of undecided) {
    logger.warn(
      { publisher: proposal.publisherHandle, candidates: [proposal.username, ...proposal.alternatives] },
      'evidence admits more than one account; left unjudged',
    );
  }

  const decided = proposals.filter(({ proposal }) => !proposal.needsJudgement);
  for (const { proposal } of decided) {
    logger.info(
      { publisher: proposal.publisherHandle, account: proposal.username, official: proposal.official },
      proposal.reason,
    );
  }

  if (env.ACCOUNTS_DATABASE_URL === undefined || env.ACCOUNTS_DATABASE_URL === '') {
    logger.warn('ACCOUNTS_DATABASE_URL is unset; nothing was stored');
    return 0;
  }

  const saved = await saveVerdicts(
    env.ACCOUNTS_DATABASE_URL,
    decided.map(({ proposal, evidence }) => ({
      evidence,
      verdict: {
        publisherHandle: proposal.publisherHandle,
        username: proposal.username,
        official: proposal.official,
        evidenceUrl: proposal.evidenceUrl,
        reason: proposal.reason,
        judgedBy: JUDGE,
      },
    })),
  );

  logger.info(
    { saved, official: decided.filter(({ proposal }) => proposal.official).length, undecided: undecided.length },
    'vetting stored',
  );
  return 0;
}

process.exitCode = await main();
