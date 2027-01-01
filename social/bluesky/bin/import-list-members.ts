#!/usr/bin/env -S node --env-file=.env.local --import tsx
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { Agent, AtpAgent } from '@atproto/api';
import { BLUESKY_ACCOUNT_HOST, BLUESKY_PUBLIC_API } from '@revue-de-presse/addresses/bluesky-hosts';
import { loadConfig } from '../src/config.ts';
import { membersToAdd, membersToRemove, type PresentMember, type WantedMember } from '../src/listMembership.ts';
import { logger } from '@revue-de-presse/social-shared/logger';

async function resolveHandles(handles: readonly string[]): Promise<WantedMember[]> {
  const appview = new Agent(BLUESKY_PUBLIC_API);
  const resolved: WantedMember[] = [];
  for (const handle of handles) {
    try {
      const { data } = await appview.com.atproto.identity.resolveHandle({ handle });
      resolved.push({ handle, did: data.did });
    } catch {
      logger.error({ handle }, 'handle does not resolve — left out of the list');
    }
  }
  return resolved;
}

async function readList(uri: string): Promise<PresentMember[]> {
  const appview = new Agent(BLUESKY_PUBLIC_API);
  const present: PresentMember[] = [];
  let cursor: string | undefined;
  do {
    const { data } = await appview.app.bsky.graph.getList({ list: uri, limit: 100, cursor });
    for (const item of data.items) {
      present.push({ did: item.subject.did, rkey: item.uri.split('/').pop() ?? '' });
    }
    cursor = data.cursor;
  } while (cursor);
  return present;
}

async function main(): Promise<number> {
  const { values } = parseArgs({ options: { 'dry-run': { type: 'boolean', default: false } } });
  const cfg = loadConfig();

  const listUri = process.env.BLUESKY_US_LIST_URI;
  if (!listUri) {
    logger.error('BLUESKY_US_LIST_URI is not set — add it to .env.local');
    return 78;
  }

  const file = new URL('../data/us-publishers.json', import.meta.url);
  const curated: { members: string[] } = JSON.parse(await readFile(file, 'utf8'));

  const wanted = await resolveHandles(curated.members);
  const present = await readList(listUri);
  const toAdd = membersToAdd(wanted, present);
  const stale = membersToRemove(wanted, present);

  for (const member of stale) {
    logger.warn({ did: member.did }, 'in the list but not in the curated file — remove it by hand if it should go');
  }

  logger.info({ curated: wanted.length, present: present.length, adding: toAdd.length }, 'membership diff');
  if (toAdd.length === 0) {
    logger.info('list already matches the curated membership');
    return 0;
  }
  if (values['dry-run']) {
    for (const member of toAdd) logger.info({ handle: member.handle }, 'would add');
    return 0;
  }

  // An app password, not the publisher's OAuth session: this tool runs by hand,
  // rarely, and an app password has no refresh that can expire between runs.
  const password = process.env.BLUESKY_APP_PASSWORD;
  if (!password) {
    logger.error('BLUESKY_APP_PASSWORD is not set — add it to .env.local');
    return 78;
  }
  const agent = new AtpAgent({ service: cfg.blueskyPdsUrl ?? BLUESKY_ACCOUNT_HOST });
  await agent.login({ identifier: cfg.blueskyHandle, password });
  const did = agent.did as string;

  let added = 0;
  for (const member of toAdd) {
    await agent.com.atproto.repo.createRecord({
      repo: did,
      collection: 'app.bsky.graph.listitem',
      record: { $type: 'app.bsky.graph.listitem', subject: member.did, list: listUri, createdAt: new Date().toISOString() },
    });
    added += 1;
    logger.info({ handle: member.handle }, 'added');
  }
  logger.info({ added }, 'import complete');
  return 0;
}

main().then((code) => process.exit(code));
