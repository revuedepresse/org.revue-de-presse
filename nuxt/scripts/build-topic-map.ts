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
//
// Adapters default to custom: TOPIC_MAP_CLUSTERER=ml,
// TOPIC_MAP_TERM_SCORER=natural, TOPIC_MAP_ENTITY_RECOGNIZER=compromise.

import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveTopicMapAdapters, topicMapAdapterKinds } from '../utils/composition/build-time';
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
import { currentKeyword } from '../utils/keyword-renames';
import { YEAR_REVIEW_YEARS } from '../utils/year-reviews';
import type { PublisherListId } from '../utils/publisher-lists';

const flag = (name: string): string | undefined => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? undefined : process.argv[at + 1];
};

const vectorsPath = flag('vectors') ?? process.env.TOPIC_MAP_VECTORS;
const positionsPath = flag('positions') ?? process.env.TOPIC_MAP_POSITIONS;
const clusters = Number(flag('clusters') ?? process.env.TOPIC_MAP_CLUSTERS ?? 60);
if (!Number.isInteger(clusters) || clusters <= 0) {
  console.error('✗ clusters must be a positive integer');
  process.exit(1);
}
const namesPath = flag('names') ?? process.env.TOPIC_MAP_NAMES;
// Which lists this run is of, and what to call what it writes. One run per
// edition: a map's subjects are clustered and named from the articles of the
// lists it draws, so a French word never names a US region.
const only = (flag('lists') ?? process.env.TOPIC_MAP_LISTS)
  ?.split(',')
  .map((name) => name.trim())
  .filter(Boolean);
const suffix = flag('suffix') ?? process.env.TOPIC_MAP_SUFFIX ?? '';

if (!vectorsPath || !positionsPath) {
  console.error('usage: build-topic-map.ts --vectors <file.jsonl> --positions <file.json>');
  process.exit(1);
}

const { clusterer, termScorer, recognizer } = await resolveTopicMapAdapters();
const kinds = topicMapAdapterKinds();
console.log(
  `adapters: clusterer=${kinds.clusterer}, terms=${kinds.termScorer}, entities=${kinds.recognizer}`,
);

const here = dirname(fileURLToPath(import.meta.url));
const assets = join(here, '..', 'server', 'assets', 'revue-de-l-annee');
const out = join(assets, `topic-map${suffix}.json`);
const outPublications = join(assets, `topic-map-publications${suffix}.json`);

// Where in the embedding each kept article sat, so the projection can be
// read by the same line.
const kept: number[] = [];
let read = 0;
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
  const at = read;
  read += 1;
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
  const lists = only ? row.lists.filter((list) => only.includes(list)) : row.lists;
  if (lists.length === 0) continue;
  row.lists = lists;

  kept.push(at);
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

const everyPosition = JSON.parse(readFileSync(positionsPath, 'utf-8')) as [number, number][];
// The projection has a place for every article embedded; this run kept the
// ones its lists carry, in the same order.
const positions = kept.map((at) => everyPosition[at]!);
if (everyPosition.length !== read) {
  console.error(`✗ ${everyPosition.length} positions for ${read} vectors`);
  process.exit(1);
}
if (positions.length !== vectors.length) {
  console.error(`✗ ${positions.length} positions for ${vectors.length} vectors`);
  process.exit(1);
}

const [first, second] = YEAR_REVIEW_YEARS;
if (first === undefined || second === undefined) {
  console.error('✗ the review compares two years; YEAR_REVIEWS declares fewer');
  process.exit(1);
}

const { assignment: clustered } = clusterer.cluster(vectors, { k: clusters, seed: 1 });

// Naming comes before the map is built, because it changes what the regions
// are: two clusters that land on one word are one subject the clustering
// split, and a cluster no word can name holds no subject at all.
const vocabulary = termScorer.vocabulary(texts);
const handles = [...new Set(articles.map((article) => article.handle))];
const rawTerms = termScorer.score(texts, clustered, clusters, { take: 25 });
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
const terms = termScorer.score(texts, assignment, named.labels.length, { take: 5 });
const properNames = namesOf(texts);
const edition = suffix === '.us' ? 'en-US' : 'fr-FR';
const names = namesPath
  ? (JSON.parse(readFileSync(namesPath, 'utf-8')) as (string | undefined)[])
  : named.labels.map((label) => currentKeyword(titled(label, properNames), edition));

const unnamed = clustered.filter((id, index) => id >= 0 && assignment[index] === -1).length;
console.log(
  `named ${named.labels.length} subjects from ${clusters} clusters, ` +
    `left out ${unnamed} articles no word could name`,
);

// The level above a subject, grouped by where the subjects landed and named
// with a word none of them carries.
const regions = named.labels.length;
const familyOf = familyOfRegion(
  regionCentres(positions, assignment, regions),
  FAMILY_COUNT,
  clusterer,
);
const familyAssignment = assignment.map((region) =>
  region < 0 ? -1 : (familyOf[region] ?? -1),
);
const families = Math.max(0, ...familyOf) + 1;
const familyRaw = termScorer.score(texts, familyAssignment, families, { take: 25 });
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
const FAMILY_HORIZON = 16;
const familyNames = familyLabels(
  vettedTerms(familyRaw, { handles, vocabulary, horizon: FAMILY_HORIZON }),
  {
    taken: names.filter((label): label is string => label !== undefined),
    leading: widestOf,
  },
).map((label) => titled(label, properNames));

console.log(`grouped ${regions} subjects into ${families} families: ${familyNames.join(', ')}`);

const whole = buildTopicMapArtifact({
  articles,
  recognizer,
  assignment,
  terms,
  positions,
  years: [first, second],
  names,
  families: { of: familyOf, labels: familyNames },
});

const artifact = {
  ...whole,
  lists: whole.lists.filter((entry) => entry.map.regions.length > 0),
};

writeFileSync(out, JSON.stringify(artifact));
const everyPublication = buildTopicPublications({
  articles: publications,
  assignment,
  years: [first, second],
});

writeFileSync(
  outPublications,
  JSON.stringify({
    ...everyPublication,
    lists: everyPublication.lists.filter((entry) => Object.keys(entry.regions).length > 0),
  }),
);

for (const entry of artifact.lists) {
  console.log(
    `${entry.list.padEnd(16)} ${String(entry.map.regions.length).padStart(3)} regions, ` +
      `${String(entry.map.edges.length).padStart(4)} edges, ${entry.map.articles} articles`,
  );
}
console.log(`\n✓ ${out}`);
console.log(`✓ ${outPublications}`);
