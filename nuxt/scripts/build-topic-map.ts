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
import { kmeans, distinctiveTerms, vocabularyOf } from '../utils/clustering';
import {
  FAMILY_COUNT,
  familyLabels,
  familyOfRegion,
  regionCentres,
} from '../utils/topic-families';
import {
  fallbackTerms,
  labelRegions,
  namesOf,
  regroupByLabel,
  titled,
  vettedTerms,
} from '../utils/topic-labels';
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

const { assignment: clustered } = kmeans(vectors, { k: clusters, seed: 1 });

// Naming comes before the map is built, because it changes what the regions
// are: two clusters that land on one word are one subject the clustering
// split, and a cluster no word can name holds no subject at all.
const vocabulary = vocabularyOf(texts);
const handles = [...new Set(articles.map((article) => article.handle))];
const rawTerms = distinctiveTerms(texts, clustered, clusters, { take: 25 });
const sizes = Array.from(
  { length: clusters },
  (_, id) => clustered.filter((entry) => entry === id).length,
);
const named = labelRegions(
  vettedTerms(rawTerms, { handles, vocabulary }),
  sizes,
  fallbackTerms(rawTerms, { handles, vocabulary }),
);
const { assignment } = regroupByLabel(clustered, named.group);
const terms = distinctiveTerms(texts, assignment, named.labels.length, { take: 5 });
const properNames = namesOf(texts);
const names = namesPath
  ? (JSON.parse(readFileSync(namesPath, 'utf-8')) as (string | undefined)[])
  : named.labels.map((label) => titled(label, properNames));

const unnamed = clustered.filter((id, index) => id >= 0 && assignment[index] === -1).length;
console.log(
  `named ${named.labels.length} subjects from ${clusters} clusters, ` +
    `left out ${unnamed} articles no word could name`,
);

// The level above a subject, grouped by where the subjects landed and named
// with a word none of them carries.
const regions = named.labels.length;
const familyOf = familyOfRegion(regionCentres(positions, assignment, regions), FAMILY_COUNT);
const familyAssignment = assignment.map((region) =>
  region < 0 ? -1 : (familyOf[region] ?? -1),
);
const families = Math.max(0, ...familyOf) + 1;
const familyRaw = distinctiveTerms(texts, familyAssignment, families, { take: 25 });
const widestOf = Array.from({ length: families }, (_, id) => {
  const held = named.labels
    .map((label, region) => ({ label, region }))
    .filter((entry) => familyOf[entry.region] === id)
    .sort(
      (a, b) =>
        assignment.filter((region) => region === b.region).length -
        assignment.filter((region) => region === a.region).length,
    );
  return held[0]?.label ?? '';
});
const familyNames = familyLabels(vettedTerms(familyRaw, { handles, vocabulary }), {
  taken: names.filter((label): label is string => label !== undefined),
  owned: Array.from({ length: families }, (_, id) =>
    names.filter((label, region): label is string => label !== undefined && familyOf[region] === id),
  ),
  fallback: widestOf,
}).map((label) => titled(label, properNames));

console.log(`grouped ${regions} subjects into ${families} families: ${familyNames.join(', ')}`);

const artifact = buildTopicMapArtifact({
  articles,
  assignment,
  terms,
  positions,
  years: [first, second],
  names,
  families: { of: familyOf, labels: familyNames },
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
