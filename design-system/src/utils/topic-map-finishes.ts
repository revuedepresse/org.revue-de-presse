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

/** The choices a reader has actually made, from which the finishes follow. */
export type MapView = {
  arrangement: 'families' | 'reading' | 'volume' | 'holders';
  holding: 'shown' | 'hidden';
};

/**
 * The finishes a view asks for, so that nobody has to tick seven boxes to
 * see the map at its best under the disposition they chose.
 *
 * Three are constant, because a map without them is worse under every
 * disposition: the keywords are named, the subjects are tied to the ones
 * they sit near, and the marks are edged so two that overlap stay two. The
 * rest follow the choice:
 *
 *   - the volume tint, only where the layout is by volume. It replaces the
 *     wash that says which family a subject belongs to, which is a fair
 *     trade when volume is the question and a loss when it is not.
 *   - the shaded regions, only where the regions mean something: laid out
 *     by family, a zone is a family; laid out any other way it is a shape
 *     drawn around whatever happens to fall inside it.
 *   - the wider spacing, once the holders are drawn, since that is when the
 *     canvas carries squares as well as circles.
 *
 * The legend is never asked for: the map no longer draws one.
 */
export const finishesFor = (view: MapView): ReadonlySet<Finish> => {
  const applied = new Set<Finish>(['labels', 'ties', 'rings']);

  if (view.arrangement === 'volume') applied.add('volume');
  if (view.arrangement === 'families') applied.add('regions');
  if (view.holding === 'shown') applied.add('spacing');

  return applied;
};
