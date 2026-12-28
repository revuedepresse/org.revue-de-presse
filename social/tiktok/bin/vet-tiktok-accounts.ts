#!/usr/bin/env -S node --import tsx
import { config as dotenvConfig } from 'dotenv';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnv } from '../src/env.ts';
import { PUBLISHER_LISTS } from '../src/types.ts';
import {
  createRevueDePresseClient,
  PAGE_ITEMS_PER_PAGE,
} from '@revue-de-presse/social-shared/revueDePresseClient';
import { createLogger } from '@revue-de-presse/social-shared/logger';
import { gatherEvidence } from '../src/vetting/gather.ts';
import { proposeVerdict } from '../src/vetting/judge.ts';
import { saveVerdicts, storedHandles } from '../src/vetting/accountStore.ts';
import type { Evidence } from '../src/vetting/evidence.ts';

const CONCURRENCY = 6;
const JUDGE = 'rules/1 over publisher-declared evidence';

const DECLARED_ROSTERS = ['../bluesky/data/us-publishers.json'];

// A publisher that has not ranked lately is still a publisher, so the
// declared roster and the days actually published are both read.
const DAYS_SURVEYED = 60;

function declaredRoster(): string[] {
  const members = new Set<string>();
  for (const path of DECLARED_ROSTERS) {
    const file = JSON.parse(readFileSync(resolve(import.meta.dirname, '..', path), 'utf8')) as {
      members?: string[];
    };
    for (const member of file.members ?? []) members.add(member);
  }
  return [...members];
}

function recentDays(today: Date, howMany: number): string[] {
  return Array.from({ length: howMany }, (_, i) =>
    new Date(today.getTime() - (i + 1) * 86_400_000).toISOString().slice(0, 10),
  );
}

async function rankedRoster(
  client: ReturnType<typeof createRevueDePresseClient>,
  today: Date,
): Promise<string[]> {
  const members = new Set<string>();
  for (const list of PUBLISHER_LISTS) {
    for (const day of recentDays(today, DAYS_SURVEYED)) {
      try {
        const top = await client.fetchTop(day, { list, limit: PAGE_ITEMS_PER_PAGE });
        for (const highlight of top) members.add(highlight.screenName);
      } catch {
        // A day the site never published ranks nobody.
      }
    }
  }
  return [...members];
}

async function main(): Promise<number> {
  dotenvConfig({ path: resolve(import.meta.dirname, '..', '.env.local') });
  const env = loadEnv();
  const logger = createLogger({ level: env.LOG_LEVEL, pretty: process.stdout.isTTY, colorize: false });
  const client = createRevueDePresseClient({
    baseUrl: env.API_BASE_URL,
    clientSecret: env.API_CLIENT_SECRET,
  });
  const alreadyJudged =
    env.ACCOUNTS_DATABASE_URL === undefined || env.ACCOUNTS_DATABASE_URL === ''
      ? []
      : await storedHandles(env.ACCOUNTS_DATABASE_URL);
  const handles = [
    ...new Set([...declaredRoster(), ...(await rankedRoster(client, new Date())), ...alreadyJudged]),
  ];
  logger.info({ publishers: handles.length, lists: PUBLISHER_LISTS.length }, 'roster assembled');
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
    proposals.map(({ proposal, evidence }) => ({
      evidence,
      verdict: {
        publisherHandle: proposal.publisherHandle,
        username: proposal.needsJudgement ? null : proposal.username,
        official: proposal.needsJudgement ? false : proposal.official,
        evidenceUrl: proposal.needsJudgement ? null : proposal.evidenceUrl,
        reason: proposal.needsJudgement
          ? `left to a person: ${[proposal.username, ...proposal.alternatives].join(' or ')}`
          : proposal.reason,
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
