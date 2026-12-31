// Keep a copy of the pictures the publications carry.
//
// The addresses recorded by the backfill point at the Bluesky CDN. A
// mirrored copy is kept instead, so a card still shows its picture when
// that address stops answering, and so the year review does not depend on
// someone else's cache to render.
//
//   pnpm exec tsx scripts/mirror-post-media.ts --into <directory> [--write] [--full]
//
// --into may be left out where ILLUSTRATIONS_TARGET names the directory,
// which is how a deployment says where its own copies belong without the
// place being written into the command that fills it.
//
// On the deployment host the directory is the one kept beside the
// publications and linked into each release, so a deploy does not discard
// what was fetched. It is named apart from the directory that holds the
// videos offered to Threads, which those are served from behind expiring
// tokens: these are plainly and permanently fetchable, and two adjacent
// names would invite one model to be applied to the other.
//
// Nothing is overwritten: a picture already kept is left alone, which
// makes a second run a resumption.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keptAt, type PostMedia } from '../utils/post-media';
import { withRetries } from '../utils/retrying';

const HERE = dirname(fileURLToPath(import.meta.url));
const AT = join(HERE, '../server/assets/revue-de-l-annee/topic-map-publications.json');
const AGENT = 'RevueDePresseMediaMirror/1.0 (year review; contact via repository)';

type Post = { media?: PostMedia[] };

/** An answer that arrived and said no. */
class Refused extends Error {
  constructor(readonly status: number) {
    super(`answered ${status}`);
  }
}

const run = async (): Promise<void> => {
  const write = process.argv.includes('--write');
  const intoAt = process.argv.indexOf('--into');

  // Only what a card shows, unless asked for more: the large copies weigh
  // twice what the small ones do and nothing displays them. Their addresses
  // stay recorded, so they can be fetched the day something does.
  const full = process.argv.includes('--full');
  const into =
    intoAt === -1 ? (process.env.ILLUSTRATIONS_TARGET || undefined) : process.argv[intoAt + 1];

  if (into === undefined) {
    process.stderr.write(
      'say where to keep them: --into <directory>, or ILLUSTRATIONS_TARGET\n',
    );
    process.exitCode = 1;

    return;
  }
  const held = JSON.parse(readFileSync(AT, 'utf8')) as { posts: Post[] };
  const wanted = new Map<string, string>();

  for (const post of held.posts) {
    for (const picture of post.media ?? []) {
      for (const address of full ? [picture.thumb, picture.full] : [picture.thumb]) {
        const name = keptAt(address);

        if (name !== undefined) wanted.set(name, address);
      }
    }
  }

  let kept = 0;
  let already = 0;
  let missing = 0;
  let unreachable = 0;

  for (const [name, address] of wanted) {
    const to = join(into, name);

    if (existsSync(to)) {
      already += 1;
      continue;
    }

    let body: ArrayBuffer;

    try {
      body = await withRetries(async () => {
        const said = await fetch(address, { headers: { 'User-Agent': AGENT } });

        // A refusal is the host's answer and asking again will not change
        // it, so it ends this picture rather than being retried.
        if (!said.ok) throw new Refused(said.status);

        return said.arrayBuffer();
      });
    } catch (refused) {
      if (refused instanceof Refused) {
        missing += 1;
        continue;
      }

      unreachable += 1;
      continue;
    }

    if (write) {
      mkdirSync(dirname(to), { recursive: true });
      writeFileSync(to, Buffer.from(body));
    }

    kept += 1;
    if (kept % 25 === 0) process.stdout.write(`\r${kept} kept, ${already} already there`);
    await new Promise((settle) => setTimeout(settle, 120));
  }

  process.stdout.write(
    `\r${wanted.size} picture(s) carried by the publications: ${kept} kept, ` +
      `${already} already there, ${missing} no longer answering, ` +
      `${unreachable} unreachable after retrying` +
      `${write ? '' : ' (nothing written: pass --write)'}\n`,
  );
};

await run();
