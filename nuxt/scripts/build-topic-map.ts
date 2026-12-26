// Writes server/assets/revue-de-l-annee/topic-map.json from the vectors and the
// projection the offline embedding tool produced.
//
// I/O only: the clustering, the class-based TF-IDF that names a region and the
// artifact's shape all live in utils/, which is tested. The model that turns
// prose into vectors runs outside this repository and hands them over as
// numbers — a 300 MB native ONNX build earns no place here for a step CI can
// never run, since CI cannot reach the snapshots either.
//
//   make topic-map VECTORS=… POSITIONS=… [CLUSTERS=60] [NAMES=…]
//
// NAMES is a JSON array of region names, one per cluster, from the labelling
// pass. Without it a region is named by its distinctive terms.

import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { kmeans, distinctiveTerms } from '../utils/clustering';
import { buildTopicMapArtifact } from '../utils/topic-map-artifact';
import { buildTopicPublications, type PublicationArticle } from '../utils/topic-publications';
import type { MapArticle } from '../utils/topic-map';
import { YEAR_REVIEW_YEARS } from '../utils/year-reviews';
import type { PublisherListId } from '../utils/publisher-lists';

const flag = (name: string): string | undefined => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? undefined : process.argv[at + 1];
};

const vectorsPath = flag('vectors') ?? process.env.TOPIC_MAP_VECTORS;
const positionsPath = flag('positions') ?? process.env.TOPIC_MAP_POSITIONS;
const clusters = Number(flag('clusters') ?? process.env.TOPIC_MAP_CLUSTERS ?? 60);
const namesPath = flag('names') ?? process.env.TOPIC_MAP_NAMES;

if (!vectorsPath || !positionsPath) {
  console.error('usage: build-topic-map.ts --vectors <file.jsonl> --positions <file.json>');
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));
const assets = join(here, '..', 'server', 'assets', 'revue-de-l-annee');
const out = join(assets, 'topic-map.json');
const outPublications = join(assets, 'topic-map-publications.json');

const vectors: number[][] = [];
const articles: MapArticle[] = [];
const publications: PublicationArticle[] = [];
const texts: string[] = [];

const reader = createInterface({
  input: createReadStream(vectorsPath),
  crlfDelay: Infinity,
});
for await (const line of reader) {
  if (!line.trim()) continue;
  const row = JSON.parse(line) as {
    day: string;
    at?: string;
    likes?: number;
    reposts?: number;
    lists: PublisherListId[];
    handle: string;
    text: string;
    uri?: string;
    avatar?: string;
    engagement: number;
    v: number[];
  };
  vectors.push(row.v);
  texts.push(row.text);
  publications.push({
    day: row.day,
    at: row.at ?? `${row.day}T00:00:00`,
    lists: row.lists,
    handle: row.handle,
    text: row.text,
    likes: row.likes ?? 0,
    reposts: row.reposts ?? 0,
    engagement: row.engagement,
    ...(row.uri ? { uri: row.uri } : {}),
    ...(row.avatar ? { avatar: row.avatar } : {}),
  });
  articles.push({
    day: row.day,
    lists: row.lists,
    handle: row.handle,
    text: row.text,
    ...(row.uri ? { uri: row.uri } : {}),
    ...(row.avatar ? { avatar: row.avatar } : {}),
    engagement: row.engagement,
  });
}

const positions = JSON.parse(readFileSync(positionsPath, 'utf-8')) as [number, number][];
if (positions.length !== vectors.length) {
  console.error(`✗ ${positions.length} positions for ${vectors.length} vectors`);
  process.exit(1);
}

const [first, second] = YEAR_REVIEW_YEARS;
if (first === undefined || second === undefined) {
  console.error('✗ the review compares two years; YEAR_REVIEWS declares fewer');
  process.exit(1);
}

const { assignment } = kmeans(vectors, { k: clusters, seed: 1 });
const terms = distinctiveTerms(texts, assignment, clusters, { take: 5 });
const names = namesPath
  ? (JSON.parse(readFileSync(namesPath, 'utf-8')) as (string | undefined)[])
  : undefined;

const artifact = buildTopicMapArtifact({
  articles,
  assignment,
  terms,
  positions,
  years: [first, second],
  ...(names ? { names } : {}),
});

writeFileSync(out, JSON.stringify(artifact));
writeFileSync(
  outPublications,
  JSON.stringify(buildTopicPublications({ articles: publications, assignment, years: [first, second] })),
);

for (const entry of artifact.lists) {
  console.log(
    `${entry.list.padEnd(16)} ${String(entry.map.regions.length).padStart(3)} regions, ` +
      `${String(entry.map.edges.length).padStart(4)} edges, ${entry.map.articles} articles`,
  );
}
console.log(`\n✓ ${out}`);
console.log(`✓ ${outPublications}`);
