export type Clustering = { assignment: number[]; centroids: number[][] };

export type ClusterOptions = { k: number; seed?: number; rounds?: number };

export type TermScoreOptions = { take?: number };

export interface Clusterer {
  cluster(points: ArrayLike<number>[], options: ClusterOptions): Clustering;
}

export interface TermScorer {
  score(
    docs: string[],
    assignment: number[],
    clusters: number,
    options?: TermScoreOptions,
  ): string[][];
  vocabulary(docs: string[]): Map<string, number>;
}

export const STOP = new Set(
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
export const ENCLITIC =
  /-(?:vous|nous|moi|toi|lui|leur|le|la|les|y|en|je|tu|il|elle|ils|elles|on|ce)$/;

// A small, seedable generator. Math.random would make the build unrepeatable.
export const prng = (seed: number): (() => number) => {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 1_000_000) / 1_000_000;
  };
};

export const sqDistance = (a: ArrayLike<number>, b: ArrayLike<number>): number => {
  let total = 0;
  for (let i = 0; i < a.length; i += 1) {
    const d = (a[i] as number) - (b[i] as number);
    total += d * d;
  }
  return total;
};

// k-means++: seeds spread out, so a run does not start with two centroids in
// the same dense region and leave a real group unclaimed.
export const seedCentroids = (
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
