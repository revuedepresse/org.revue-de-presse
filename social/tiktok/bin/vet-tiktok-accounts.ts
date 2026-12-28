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
import { DAYS_SURVEYED, rankedRoster } from '../src/vetting/roster.ts';
import { proposeVerdict } from '../src/vetting/judge.ts';
import { chosenUsernames, confirmChosenAccount } from '../src/vetting/confirmChoice.ts';
import { withholdsVerdict } from '../src/vetting/informative.ts';
import { TIKTOK_ACCOUNTS } from '../src/tiktokMentions.ts';

import type { Evidence } from '../src/vetting/evidence.ts';

const CONCURRENCY = 6;
const JUDGE = 'rules/1 over publisher-declared evidence';

const DECLARED_ROSTERS = ['../bluesky/data/us-publishers.json'];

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

async function main(): Promise<number> {
  dotenvConfig({ path: resolve(import.meta.dirname, '..', '.env.local') });
  const env = loadEnv();
  const logger = createLogger({ level: env.LOG_LEVEL, pretty: process.stdout.isTTY, colorize: false });
  const client = createRevueDePresseClient({
    baseUrl: env.API_BASE_URL,
    clientSecret: env.API_CLIENT_SECRET,
  });
  const alreadyJudged = (await client.fetchVettedAccounts()).map((a) => a.publisherHandle);
  const handles = [
    ...new Set([...declaredRoster(), ...(await rankedRoster(client, new Date(), PAGE_ITEMS_PER_PAGE)), ...alreadyJudged]),
  ];
  logger.info({ publishers: handles.length, lists: PUBLISHER_LISTS.length }, 'roster assembled');
  const queue = [...handles];
  const gathered: Evidence[] = [];

  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (;;) {
        const handle = queue.shift();
        if (handle === undefined) return;
        gathered.push(
          await gatherEvidence(handle, fetch, chosenUsernames(handle, TIKTOK_ACCOUNTS)),
        );
      }
    }),
  );

  const proposals = gathered.map((evidence) => {
    const proposal = proposeVerdict(evidence);
    return {
      evidence,
      proposal: confirmChosenAccount(proposal, evidence, TIKTOK_ACCOUNTS) ?? proposal,
    };
  });
  const withheld = proposals.filter(({ evidence }) => withholdsVerdict(evidence));
  for (const { proposal, evidence } of withheld) {
    logger.warn(
      { publisher: proposal.publisherHandle, pagesRead: evidence.pagesRead.length },
      'its pages answered but named neither the publisher nor an account; nothing recorded',
    );
  }

  const reported = proposals.filter(({ evidence }) => !withholdsVerdict(evidence));
  const undecided = reported.filter(({ proposal }) => proposal.needsJudgement);
  for (const { proposal } of undecided) {
    logger.warn(
      { publisher: proposal.publisherHandle, candidates: [proposal.username, ...proposal.alternatives] },
      'evidence admits more than one account; left unjudged',
    );
  }

  const decided = reported.filter(({ proposal }) => !proposal.needsJudgement);
  for (const { proposal } of decided) {
    logger.info(
      { publisher: proposal.publisherHandle, account: proposal.username, official: proposal.official },
      proposal.reason,
    );
  }

  const saved = await client.recordAccountVerdicts(
    JUDGE,
    reported.map(({ proposal, evidence }) => ({
      publisherHandle: proposal.publisherHandle,
      username: proposal.needsJudgement ? null : proposal.username,
      official: proposal.needsJudgement ? false : proposal.official,
      evidenceUrl: proposal.needsJudgement ? null : proposal.evidenceUrl,
      reason: proposal.needsJudgement
        ? `left to a person: ${[proposal.username, ...proposal.alternatives].join(' or ')}`
        : proposal.reason,
      evidence,
    })),
  );

  logger.info(
    {
      saved,
      official: decided.filter(({ proposal }) => proposal.official).length,
      undecided: undecided.length,
      withheld: withheld.length,
    },
    'vetting stored',
  );
  return 0;
}

process.exitCode = await main();
