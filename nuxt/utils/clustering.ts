// k-means over sentence embeddings, and the terms that tell clusters apart.
//
// Deterministic by construction: the seed drives k-means++ initialisation, so
// a rebuild of the artifact produces the same map rather than reshuffling
// every region under the reader.

export type Clustering = { assignment: number[]; centroids: number[][] };

// A small, seedable generator. Math.random would make the build unrepeatable.
const prng = (seed: number): (() => number) => {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 1_000_000) / 1_000_000;
  };
};

const sqDistance = (a: ArrayLike<number>, b: ArrayLike<number>): number => {
  let total = 0;
  for (let i = 0; i < a.length; i += 1) {
    const d = (a[i] as number) - (b[i] as number);
    total += d * d;
  }
  return total;
};

// k-means++: seeds spread out, so a run does not start with two centroids in
// the same dense region and leave a real group unclaimed.
const seedCentroids = (
  points: ArrayLike<number>[],
  k: number,
  random: () => number,
): number[][] => {
  const width = points[0]?.length ?? 0;
  const first = Math.floor(random() * points.length);
  const chosen = [Array.from(points[first] ?? new Array(width).fill(0))];

  while (chosen.length < k) {
    const nearest = points.map((point) =>
      Math.min(...chosen.map((centroid) => sqDistance(point, centroid))),
    );
    const total = nearest.reduce((sum, d) => sum + d, 0);
    if (total === 0) break;

    let target = random() * total;
    let index = 0;
    while (index < nearest.length - 1 && target > (nearest[index] as number)) {
      target -= nearest[index] as number;
      index += 1;
    }
    chosen.push(Array.from(points[index] ?? new Array(width).fill(0)));
  }

  return chosen;
};

export const kmeans = (
  points: ArrayLike<number>[],
  { k, seed = 1, rounds = 40 }: { k: number; seed?: number; rounds?: number },
): Clustering => {
  if (points.length === 0) return { assignment: [], centroids: [] };

  const random = prng(seed);
  const width = points[0]?.length ?? 0;
  let centroids = seedCentroids(points, Math.min(k, points.length), random);
  let assignment = new Array<number>(points.length).fill(0);

  for (let round = 0; round < rounds; round += 1) {
    let moved = false;

    points.forEach((point, index) => {
      let best = 0;
      let bestDistance = Infinity;
      centroids.forEach((centroid, c) => {
        const d = sqDistance(point, centroid);
        if (d < bestDistance) {
          bestDistance = d;
          best = c;
        }
      });
      if (assignment[index] !== best) moved = true;
      assignment[index] = best;
    });

    const sums = centroids.map(() => new Array<number>(width).fill(0));
    const counts = centroids.map(() => 0);
    points.forEach((point, index) => {
      const c = assignment[index] as number;
      counts[c] = (counts[c] ?? 0) + 1;
      const sum = sums[c] as number[];
      for (let i = 0; i < width; i += 1) sum[i] = (sum[i] ?? 0) + (point[i] as number);
    });

    centroids = centroids.map((centroid, c) =>
      (counts[c] ?? 0) === 0
        ? centroid
        : (sums[c] as number[]).map((total) => total / (counts[c] as number)),
    );

    if (!moved && round > 0) break;
  }

  return { assignment, centroids };
};

const STOP = new Set(
  ('le la les un une des du de d et en au aux a à il elle ils elles on nous ' +
    'vous je tu ce cet cette ces qui que quoi dont ou où mais donc or ni car ' +
    'ne pas plus moins sur sous dans par pour avec sans son sa ses leur leurs ' +
    'notre nos votre vos mon ma mes est sont été être avoir ont eu fait faire ' +
    'tout tous toute toutes se s y n c qu lors après avant depuis entre vers ' +
    'chez si comme quand alors aussi encore déjà très bien peu beaucoup cela ' +
    'ça ceux celle celles celui plus dit ans ' +
    // The persons of the verbs every piece of prose carries. Without them
    // a word like « suis » reaches the map as a subject of its own.
    'suis es sommes êtes sont étais était étions étiez étaient serai sera ' +
    'serons serez seront serait seraient soit soient ai as avons avez avait ' +
    'avais avions aviez avaient aura auront aurait auraient peut peux ' +
    'pouvons pouvez peuvent pourra pourrait doit dois devons devez doivent ' +
    'devrait veut veux voulons voulez veulent voudrait va vais allons allez ' +
    'vont allait allaient ira iront faut fais faisons faites font faisait ' +
    'disent disait vient viennent venait savoir sait savent voir vu voit ' +
    'prend prennent donne donnent met mettent ' +
    // What a post says to its readers rather than about the world.
    'merci bonjour bonsoir bravo svp stp coucou salut').split(' '),
);

// A verb wearing its pronoun behind a hyphen — « adonnez-vous », « dites-le »
// — is an address to the reader, not a subject the year was about.
const ENCLITIC =
  /-(?:vous|nous|moi|toi|lui|leur|le|la|les|y|en|je|tu|il|elle|ils|elles|on|ce)$/;

const tokens = (text: string): string[] =>
  (text.toLowerCase().match(/[\p{L}][\p{L}'’-]{2,}/gu) ?? [])
    .map((word) => word.replace(/['’-]+$/, ''))
    .filter((word) => word.length > 2 && !STOP.has(word) && !ENCLITIC.test(word));

// Class-based TF-IDF: a term scores for a cluster by how much that cluster
// uses it against how much every cluster does. A word all clusters share —
// the stopwords the list above misses — scores near zero everywhere.
export const distinctiveTerms = (
  docs: string[],
  assignment: number[],
  clusters: number,
  { take = 6 }: { take?: number } = {},
): string[][] => {
  const perCluster = Array.from({ length: clusters }, () => new Map<string, number>());
  const overall = new Map<string, number>();

  docs.forEach((doc, index) => {
    const cluster = assignment[index];
    if (cluster === undefined || cluster < 0 || cluster >= clusters) return;
    const bag = perCluster[cluster] as Map<string, number>;
    for (const term of tokens(doc)) {
      bag.set(term, (bag.get(term) ?? 0) + 1);
      overall.set(term, (overall.get(term) ?? 0) + 1);
    }
  });

  const everything = [...overall.values()].reduce((sum, n) => sum + n, 0) || 1;

  return perCluster.map((bag) => {
    const size = [...bag.values()].reduce((sum, n) => sum + n, 0) || 1;
    return [...bag.entries()]
      .map(([term, n]) => {
        const here = n / size;
        const anywhere = (overall.get(term) ?? 0) / everything;
        return { term, score: here * Math.log(here / anywhere + 1e-9) };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, take)
      .map((row) => row.term);
  });
};

// How often the corpus writes each word, by the same tokenising the terms
// are counted with: what tells a plural from a name that ends in s.
export const vocabularyOf = (docs: string[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const doc of docs) {
    for (const term of tokens(doc)) counts.set(term, (counts.get(term) ?? 0) + 1);
  }
  return counts;
};
