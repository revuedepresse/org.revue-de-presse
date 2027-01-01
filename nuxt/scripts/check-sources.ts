// Compare the outlets of the sources pages with their accounts on Bluesky.
//
//   pnpm exec tsx scripts/check-sources.ts [--write]
//
// --write records the new pictures. A new handle is only reported: posts are
// joined to an outlet by its handle, so the API has to follow it first.
// Ends with 1 when a handle changed or an account is gone.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BLUESKY_PUBLIC_API, PICTURE_HOST, pathOnHost } from '@revue-de-presse/addresses/bluesky-hosts';
import { PUBLISHER_LIST_IDS } from '../utils/publisher-lists';
import { accountOf, movedSince, type Account } from '../utils/sources-check';
import { sourcesOf } from '../../design-system/src/utils/sources';

const SOURCES = fileURLToPath(new URL('../../design-system/src/utils/sources.ts', import.meta.url));
const MOST_AT_ONCE = 25;

const pictureIn = (address: string): string | undefined =>
  /^\/img\/avatar(?:_thumbnail)?\/plain\/(did:[a-z0-9]+:[\w.:-]+\/\w+)(?:@\w+)?$/
    .exec(pathOnHost(PICTURE_HOST, address) ?? '')?.[1];

type Profiles = { profiles: { did: string; handle: string; avatar?: string }[] };

const accounts = async (dids: readonly string[]): Promise<[string, Account][]> => {
  const asked = dids.map((did) => `actors=${encodeURIComponent(did)}`).join('&');
  const said = await fetch(`${BLUESKY_PUBLIC_API}/xrpc/app.bsky.actor.getProfiles?${asked}`);

  if (!said.ok) throw new Error(`the accounts could not be read: ${said.status}`);

  const { profiles }: Profiles = await said.json();

  return profiles.map(({ did, handle, avatar }) => {
    const picture = avatar === undefined ? undefined : pictureIn(avatar);

    return [did, { handle, ...(picture === undefined ? {} : { avatar: picture }) }];
  });
};

const rows = new Map(PUBLISHER_LIST_IDS.flatMap((list) => sourcesOf(list).roster).map((row) => [row.handle, row.avatar]));
const listed = [...rows].map(([handle, avatar]) => {
  const picture = pictureIn(avatar);

  if (picture === undefined) throw new Error(`the avatar of ${handle} is not one of an account`);

  return { handle, picture };
});
const dids = listed.map(({ picture }) => accountOf(picture));
const batches = Array.from({ length: Math.ceil(dids.length / MOST_AT_ONCE) }, (_, at) =>
  dids.slice(at * MOST_AT_ONCE, (at + 1) * MOST_AT_ONCE));
const known = new Map((await Promise.all(batches.map(accounts))).flat());
const { renamed, repictured, missing } = movedSince(listed, known);

if (process.argv.includes('--write') && repictured.length > 0) {
  const now = repictured.reduce((file, { from, to }) => file.replaceAll(`'${from}'`, `'${to}'`), readFileSync(SOURCES, 'utf8'));
  writeFileSync(SOURCES, now);
}

process.stdout.write([
  `${listed.length} outlets read`,
  ...renamed.map(({ from, to }) => `renamed: ${from} is now ${to}`),
  ...missing.map((handle) => `gone: ${handle}`),
  ...repictured.map(({ handle }) => `new picture: ${handle}`),
  '',
].join('\n'));

if (renamed.length > 0 || missing.length > 0) process.exitCode = 1;
