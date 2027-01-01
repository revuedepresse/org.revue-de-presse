// Re-point the stored avatars at addresses that still answer.
//
// An avatar address carries the content hash of the picture, so it changes
// whenever an outlet changes its picture and the old address stops
// answering. A dead one is not visibly dead: the card falls back to an
// initial, which looks like a design rather than a fault.
//
//   pnpm exec tsx scripts/refresh-avatars.ts [--write]
//
// Without --write it reports and changes nothing.

import { BLUESKY_PUBLIC_API } from '@revue-de-presse/addresses/bluesky-hosts';
import { avatarAddress, avatarsIn, repointed } from '../utils/avatar-fields';
import { readFileSync, writeFileSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const ASSETS = 'server/assets/revue-de-l-annee';
const PROFILE = `${BLUESKY_PUBLIC_API}/xrpc/app.bsky.actor.getProfile`;


const answers = async (url: string): Promise<boolean> => {
  try {
    const said = await fetch(url, { method: 'GET', redirect: 'error' });

    return said.ok;
  } catch {
    return false;
  }
};

// The record keeps the thumbnail, which is what the drawing and the cards
// ask for; the profile states the full-size one.
const asThumbnail = (url: string): string =>
  url.replace('/img/avatar/plain/', '/img/avatar_thumbnail/plain/');

const avatarOf = async (handle: string): Promise<string | undefined> => {
  const said = await fetch(`${PROFILE}?actor=${encodeURIComponent(handle)}`);

  if (!said.ok) return undefined;

  const profile = (await said.json()) as { avatar?: unknown };
  const avatar = avatarAddress(profile.avatar);

  return avatar === undefined ? undefined : asThumbnail(avatar);
};


const run = async (): Promise<void> => {
  const write = process.argv.includes('--write');
  const files = readdirSync(ASSETS).filter((name) => name.endsWith('.json'));
  const stored = new Map<string, Set<string>>();

  for (const name of files) {
    avatarsIn(JSON.parse(readFileSync(join(ASSETS, name), 'utf8')), (handle, avatar) => {
      if (avatarAddress(avatar) === undefined) return;
      stored.set(handle, (stored.get(handle) ?? new Set()).add(avatar));
    });
  }

  const dead = new Map<string, string[]>();

  for (const [handle, addresses] of stored) {
    const gone: string[] = [];

    for (const address of addresses) if (!(await answers(address))) gone.push(address);

    if (gone.length > 0) dead.set(handle, gone);
  }

  if (dead.size === 0) {
    process.stdout.write(`every avatar of ${stored.size} outlets answers\n`);

    return;
  }

  const swap = new Map<string, string>();
  const lost: string[] = [];

  for (const [handle, gone] of dead) {
    const now = await avatarOf(handle);

    if (now === undefined || !(await answers(now))) {
      lost.push(handle);

      continue;
    }

    for (const address of gone) swap.set(address, now);
  }

  for (const name of files) {
    const at = join(ASSETS, name);
    const was = readFileSync(at, 'utf8');
    const now = repointed(was, swap);

    if (now !== was && write) writeFileSync(at, now);
  }

  process.stdout.write(
    `${swap.size} address(es) re-pointed over ${dead.size - lost.length} outlet(s)` +
      `${write ? '' : ' (nothing written: pass --write)'}\n`,
  );

  if (lost.length > 0) {
    process.stdout.write(`no avatar to be had for: ${lost.join(', ')}\n`);
  }
};

await run();
