// Writes a corpus of cleaned article texts for the offline embedding tool.
//
// I/O only: the one decision it carries — what the prose of a post is — lives
// in utils/quotes.ts, which is tested. A post that was nothing but a link
// cleans to an empty string and is left out; it has no subject to place.
//
// One line per post, not per list. The three lists are three daily top tens
// over overlapping memberships, and `fr-coop-medias` is by definition the
// union of the other two, so a post ranked by several is still one post with
// one subject — it carries the lists that ranked it and is embedded once.
//
// Run by hand, like the year review: CI cannot reach the snapshots.
//
//   make topic-corpus SNAPSHOTS=/path/to/a/local/copy OUT=/path/to/corpus.jsonl

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { plainText } from '../utils/quotes';
import { DEFAULT_RANKING } from '../utils/rankings';
import { type PublisherListId } from '../utils/publisher-lists';
import { partsOfSnapshot } from '../utils/artifact-vocabulary';
import type { SnapshotRecord } from '../utils/year-review';

const flag = (name: string): string | undefined => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? undefined : process.argv[at + 1];
};

const snapshots = flag('snapshots') ?? process.env.TOPIC_CORPUS_SNAPSHOTS;
const out = flag('out') ?? process.env.TOPIC_CORPUS_OUT;

if (!snapshots || !out) {
  console.error('usage: build-topic-corpus.ts --snapshots <dir> --out <file.jsonl>');
  process.exit(1);
}

type Post = {
  day: string;
  at: string;
  handle: string;
  likes: number;
  reposts: number;
  engagement: number;
  text: string;
  uri?: string;
  avatar?: string;
  lists: PublisherListId[];
};

const posts = new Map<string, Post>();
let read = 0;
let dropped = 0;

for (const file of readdirSync(snapshots).sort()) {
  // The file names a list as the API did; the site spells it after its
  // address, and everything below reads the site's spelling.
  const named = partsOfSnapshot(file);
  if (!named) continue;
  const { day, ranking } = named;
  const list = named.list as PublisherListId;
  if (ranking !== DEFAULT_RANKING) continue;

  const records: SnapshotRecord[] = JSON.parse(readFileSync(join(snapshots, file), 'utf-8'));
  for (const record of records) {
    read += 1;
    const text = plainText(record.text ?? '');
    if (!text) {
      dropped += 1;
      continue;
    }
    const id = `${day}\u0000${record.screen_name}\u0000${text}`;
    const held = posts.get(id);
    if (held) {
      held.lists.push(list as PublisherListId);
      // The lists disagree on a post's reach only by when they read it; the
      // widest reading is the one to keep.
      const engagement = (record.likes ?? 0) + (record.reposts ?? 0);
      if (engagement > held.engagement) {
        held.engagement = engagement;
        held.likes = record.likes ?? 0;
        held.reposts = record.reposts ?? 0;
      }
      continue;
    }
    posts.set(id, {
      day,
      at: record.date,
      handle: record.screen_name,
      likes: record.likes ?? 0,
      reposts: record.reposts ?? 0,
      engagement: (record.likes ?? 0) + (record.reposts ?? 0),
      text,
      ...(record.publication_id ? { uri: record.publication_id } : {}),
      ...(record.avatar_url ? { avatar: record.avatar_url } : {}),
      lists: [list as PublisherListId],
    });
  }
}

const lines = [...posts.values()].map((post) => JSON.stringify(post));
writeFileSync(out, `${lines.join('\n')}\n`);
console.log(
  `read ${read} records, wrote ${lines.length} distinct posts, dropped ${dropped} with no prose`,
);
