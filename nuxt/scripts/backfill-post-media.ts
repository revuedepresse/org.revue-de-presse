// Record the pictures the stored publications carry.
//
// The collector keeps the whole post, but the year-review snapshot projects
// a handful of fields and the pictures were not among them. This asks the
// public API for them, newest first, so a run stopped at any point has
// already done the most recent year.
//
//   pnpm exec tsx scripts/backfill-post-media.ts [--write] [--take 500]
//
// Only a picture that states its shape is recorded: without one a card
// cannot reserve its room, which is the fault this exists to fix.

import { BLUESKY_PUBLIC_API } from '@revue-de-presse/addresses/bluesky-hosts';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atUriOf, mediaOf, newestFirst, type PostMedia } from '../utils/post-media';

const HERE = dirname(fileURLToPath(import.meta.url));
const AT = join(HERE, '../server/assets/revue-de-l-annee/topic-map-publications.json');
const BATCH = 25;
const AGENT = 'RevueDePresseMediaBackfill/1.0 (year review; contact via repository)';

type Post = { url: string; at: string; media?: PostMedia[]; noMedia?: true };

const asked = async (uris: string[]): Promise<Record<string, unknown>[]> => {
  const where = `${BLUESKY_PUBLIC_API}/xrpc/app.bsky.feed.getPosts?${uris
    .map((uri) => `uris=${encodeURIComponent(uri)}`)
    .join('&')}`;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const said = await fetch(where, { headers: { 'User-Agent': AGENT } });

    if (said.ok) return ((await said.json()) as { posts?: Record<string, unknown>[] }).posts ?? [];
    // Asked too fast, or the service is unwell: wait longer each time rather
    // than giving up on the rest of the run.
    if (said.status !== 429 && said.status < 500) return [];

    await new Promise((settle) => setTimeout(settle, 2000 * (attempt + 1)));
  }

  return [];
};

const run = async (): Promise<void> => {
  const write = process.argv.includes('--write');
  const takeAt = process.argv.indexOf('--take');
  const take = takeAt === -1 ? Infinity : Number(process.argv[takeAt + 1]);

  const held = JSON.parse(readFileSync(AT, 'utf8')) as { posts: Post[] };
  const byUri = new Map<string, Post[]>();

  // Already answered for, either way: a run picks up where the last stopped.
  for (const post of newestFirst(held.posts)) {
    if (post.media !== undefined || post.noMedia === true) continue;

    const uri = atUriOf(post.url);

    if (uri === undefined) continue;

    byUri.set(uri, [...(byUri.get(uri) ?? []), post]);
  }

  const uris = [...byUri.keys()].slice(0, Number.isFinite(take) ? take : undefined);
  let pictured = 0;
  let answered = 0;

  for (let at = 0; at < uris.length; at += BATCH) {
    const batch = uris.slice(at, at + BATCH);

    for (const post of await asked(batch)) {
      const uri = post.uri as string;
      const mine = byUri.get(uri);

      if (mine === undefined) continue;

      answered += 1;
      const pictures = mediaOf(post);

      for (const one of mine) {
        if (pictures.length > 0) one.media = pictures;
        else one.noMedia = true;
      }

      if (pictures.length > 0) pictured += 1;
    }

    // Written as it goes, not at the end: a run that is interrupted keeps
    // what it has asked for, which is what makes the next one a resumption
    // rather than a restart.
    if (write) writeFileSync(AT, `${JSON.stringify(held)}\n`);

    process.stdout.write(
      `\r${Math.min(at + BATCH, uris.length)}/${uris.length} asked, ${pictured} carry a picture`,
    );
    await new Promise((settle) => setTimeout(settle, 250));
  }

  process.stdout.write('\n');

  if (write) writeFileSync(AT, `${JSON.stringify(held)}\n`);

  process.stdout.write(
    `${answered} post(s) answered, ${pictured} carry a picture` +
      `${write ? '' : ' (nothing written: pass --write)'}\n`,
  );
};

await run();
