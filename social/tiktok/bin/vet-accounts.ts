#!/usr/bin/env -S node --import tsx
import { config as dotenvConfig } from 'dotenv';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnv } from '../src/env.ts';
import { PUBLISHER_LISTS } from '../src/types.ts';
import {
  createRevueDePresseClient,
  PAGE_ITEMS_PER_PAGE,
  type RevueDePresseClient,
} from '@revue-de-presse/social-shared/revueDePresseClient';
import { createLogger } from '@revue-de-presse/social-shared/logger';
import {
  gatherEvidence,
  htmlReaderFor,
  guessedFromHandle,
  guessedUsername,
  offerCandidate,
  probeProfileBacklink,
  suffixedUsernames,
} from '@revue-de-presse/social-shared/vetting';
import { DAYS_SURVEYED, rankedRoster } from '@revue-de-presse/social-shared/vetting';
import { proposeVerdict } from '@revue-de-presse/social-shared/vetting';
import { chosenUsernames, confirmChosenAccount } from '@revue-de-presse/social-shared/vetting';
import { withholdsVerdict } from '@revue-de-presse/social-shared/vetting';
import { DESCRIPTORS, THREADS, TIKTOK } from '@revue-de-presse/social-shared/vetting';
import { TIKTOK_ACCOUNTS, type TikTokAccount } from '../src/tiktokMentions.ts';

import type { Evidence } from '@revue-de-presse/social-shared/vetting';
import type { Proposal } from '@revue-de-presse/social-shared/vetting';
import type { SocialPlatform } from '@revue-de-presse/social-shared/revueDePresseClient';

type Judged = { evidence: Evidence; proposal: Proposal };

// No person has chosen a Threads account yet: a withheld verdict mentions nobody.
const THREADS_ACCOUNTS: Record<string, TikTokAccount> = {};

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
  const reader = await htmlReaderFor(env.VETTING_HTML_READER);
  const logger = createLogger({ level: env.LOG_LEVEL, pretty: process.stdout.isTTY, colorize: false });
  const client = createRevueDePresseClient({
    baseUrl: env.API_BASE_URL,
    clientSecret: env.API_CLIENT_SECRET,
  });
  const alreadyJudged: string[] = [];
  for (const { platform } of DESCRIPTORS) {
    alreadyJudged.push(...(await client.fetchVettedAccounts(platform)).map((a) => a.publisherHandle));
  }
  const handles = [
    ...new Set([...declaredRoster(), ...(await rankedRoster(client, new Date(), PAGE_ITEMS_PER_PAGE)), ...alreadyJudged]),
  ];
  logger.info({ publishers: handles.length, lists: PUBLISHER_LISTS.length }, 'roster assembled');
  const queue = [...handles];
  const judged = new Map<SocialPlatform, Judged[]>(DESCRIPTORS.map((d) => [d.platform, []]));

  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (;;) {
        const handle = queue.shift();
        if (handle === undefined) return;
        const gathered = await gatherEvidence(
          handle,
          DESCRIPTORS,
          fetch,
          chosenUsernames(handle, TIKTOK_ACCOUNTS),
          reader,
        );

        const tiktokEvidence = gathered.get(TIKTOK.platform) as Evidence;
        const proposed = proposeVerdict(tiktokEvidence, TIKTOK);
        const tiktok = confirmChosenAccount(proposed, tiktokEvidence, TIKTOK_ACCOUNTS, TIKTOK) ?? proposed;
        judged.get(TIKTOK.platform)?.push({ evidence: tiktokEvidence, proposal: tiktok });

        const threadsEvidence = gathered.get(THREADS.platform) as Evidence;
        if (tiktok.username !== null && !tiktok.needsJudgement) {
          await offerCandidate(threadsEvidence, tiktok.username, THREADS);
        }
        for (const username of chosenUsernames(handle, THREADS_ACCOUNTS)) {
          await offerCandidate(threadsEvidence, username, THREADS);
        }
        let proposedThreads = proposeVerdict(threadsEvidence, THREADS);
        if (!proposedThreads.official) {
          for (const candidate of candidatesFor(handle, threadsEvidence)) {
            await probeProfileBacklink(threadsEvidence, candidate, THREADS, fetch, reader);
          }
          proposedThreads = proposeVerdict(threadsEvidence, THREADS);
        }
        const threads =
          confirmChosenAccount(proposedThreads, threadsEvidence, THREADS_ACCOUNTS, THREADS) ??
          proposedThreads;
        judged.get(THREADS.platform)?.push({ evidence: threadsEvidence, proposal: threads });
      }
    }),
  );

  for (const [platform, proposals] of judged) {
    await record(client, logger.child({ platform }), platform, proposals);
  }
  return 0;
}

/**
 * The handles a publisher's own profile would plausibly sit under. Each is a
 * guess and proves nothing by itself: only the address a profile declares
 * turns one into evidence.
 */
function candidatesFor(handle: string, evidence: Evidence): string[] {
  const guesses = [
    ...(evidence.website === null ? [] : [guessedUsername(evidence.website)]),
    guessedFromHandle(handle),
    ...(evidence.website === null ? [] : suffixedUsernames(evidence.website)),
  ];
  return [...new Set(guesses.filter((guess) => guess.length >= 3))];
}

async function record(
  client: RevueDePresseClient,
  logger: ReturnType<typeof createLogger>,
  platform: SocialPlatform,
  proposals: readonly Judged[],
): Promise<void> {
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
    platform,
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
}

process.exitCode = await main();
