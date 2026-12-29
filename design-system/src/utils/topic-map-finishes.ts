/**
 * The map's refinements, each one applied or withheld on its own so a reader
 * can see what each is worth rather than take or leave the lot.
 */
export type Finish =
  | 'ties'
  | 'labels'
  | 'rings'
  | 'volume'
  | 'regions'
  | 'legend'
  | 'spacing';

export const FINISHES: Finish[] = [
  'ties',
  'labels',
  'rings',
  'volume',
  'regions',
  'legend',
  'spacing',
];

// Every finish but the volume tint, which replaces the wash that says
// which family a subject belongs to. The size already carries the volume,
// so the tint is offered rather than assumed.
export const FINISHES_BY_DEFAULT: ReadonlySet<Finish> = new Set(
  FINISHES.filter((finish) => finish !== 'volume'),
);

/** The word each finish answers to in an address. */
const WORDS: Record<Finish, string> = {
  ties: 'liens',
  labels: 'etiquettes',
  rings: 'anneaux',
  volume: 'volume',
  regions: 'zones',
  legend: 'legende',
  spacing: 'espacement',
};

const NONE = 'aucun';

const BY_WORD = new Map<string, Finish>(
  (Object.entries(WORDS) as [Finish, string][]).map(([finish, word]) => [word, finish]),
);

export const finishesAsText = (chosen: ReadonlySet<Finish>): string =>
  chosen.size === 0
    ? NONE
    : FINISHES.filter((one) => chosen.has(one))
        .map((one) => WORDS[one])
        .toSorted()
        .join(',');

export const finishesFromText = (said: string | undefined): ReadonlySet<Finish> => {
  if (said === undefined) return FINISHES_BY_DEFAULT;
  if (said.trim() === NONE || said.trim() === '') return new Set<Finish>();

  return new Set(
    said
      .split(',')
      .map((word) => BY_WORD.get(word.trim()))
      .filter((one): one is Finish => one !== undefined),
  );
};
