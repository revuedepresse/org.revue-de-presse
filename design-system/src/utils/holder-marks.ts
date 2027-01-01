// The holders drawn on the map: the ones nobody else holds, standing where
// the titles they hold stand. The companies between a person and a title are
// kept as the chain rather than drawn, because drawing all of them buries
// the map they are meant to explain.

export type HolderKind =
  | 'person'
  | 'family'
  | 'group'
  | 'public'
  | 'cooperative'
  | 'non-profit'
  | 'employees';

export type Holding = {
  what: string;
  share?: number;
  /** Set where the source says the holder funds it rather than owns it. */
  tie?: 'finance';
};

export type Holder = {
  id: string;
  label: string;
  kind: HolderKind;
  holds: Holding[];
  source: string;
  /** The day the source itself was last revised, ISO-8601. */
  asOf: string;
  recorded: string;
  /** The page describing this holder, where one was matched with confidence. */
  wikipedia?: string;
};

export type PlacedOutlet = { handle: string; x: number; y: number };

export type HolderMark = {
  id: string;
  label: string;
  wikipedia?: string;
  kind: HolderKind;
  x: number;
  y: number;
  /** The handles it holds, drawn or not. */
  holds: string[];
  /** For each handle, the companies it is held through, top down. */
  through: Record<string, string[]>;
  /** The share stated at the first step, where the source states one. */
  share?: number;
};

/** How far a holder stands off the titles it holds, in the drawing's units.
 *  A holder of one title would otherwise sit exactly on it, behind the mark
 *  it is there to explain. */
const CLEARANCE = 7;

/** Whether anybody else holds this holder: an ultimate holder is the one the
 *  drawing places, because a chain drawn whole buries the map. */
export const isUltimate = (holders: Holder[], id: string): boolean => {
  const byId = new Set(holders.map((holder) => holder.id));

  return !holders.some((holder) =>
    holder.holds.some((one) => one.what === id && byId.has(one.what)),
  );
};

/** Every title at the end of a holder's chains, however many companies lie
 *  between. The titles themselves are whatever is not a holder. */
export const heldTitles = (holders: Holder[], id: string): string[] => {
  const byId = new Map(holders.map((holder) => [holder.id, holder]));
  const titles: string[] = [];
  const seen = new Set<string>();

  const walk = (at: string): void => {
    if (seen.has(at)) return;

    seen.add(at);

    for (const { what } of byId.get(at)?.holds ?? []) {
      if (byId.has(what)) {
        walk(what);

        continue;
      }

      if (!titles.includes(what)) titles.push(what);
    }
  };

  walk(id);

  return titles;
};

/** The titles a holder reaches only by funding something on the way. */
export const financedTitles = (holders: Holder[], id: string): string[] => {
  const byId = new Map(holders.map((holder) => [holder.id, holder]));
  const owned = new Set<string>();

  const walk = (at: string): void => {
    if (owned.has(at)) return;

    owned.add(at);

    for (const { what, tie } of byId.get(at)?.holds ?? []) if (tie !== 'finance') walk(what);
  };

  walk(id);

  return heldTitles(holders, id).filter((title) => !owned.has(title));
};

export type Credit = { source: string; asOf: string; holders: string[] };

/** The sources the holdings were read from, newest first, and whose holdings
 *  each one vouches for. */
export const creditsOf = (holders: Holder[]): Credit[] => {
  const credits: Credit[] = [];

  for (const { source, asOf, label } of holders) {
    const known = credits.find((one) => one.source === source && one.asOf === asOf);

    if (known === undefined) credits.push({ source, asOf, holders: [label] });
    else known.holders.push(label);
  }

  return credits.sort((one, other) => other.asOf.localeCompare(one.asOf));
};

/** The side of the square a holder is drawn as, in the drawing's units. */
export const HOLDER_MARK = 3.2;

/** The drawing a mark has to stay inside, where one is given. */
export type Field = { width: number; height: number };

const held = (at: number, low: number, high: number): number =>
  Math.min(Math.max(at, low), Math.max(low, high));

export const holderMarks = (
  holders: Holder[],
  outlets: PlacedOutlet[],
  clearance = CLEARANCE,
  field?: Field,
): HolderMark[] => {
  const byId = new Map(holders.map((holder) => [holder.id, holder]));
  const placed = new Map(outlets.map((outlet) => [outlet.handle, outlet]));
  const under = new Set(
    holders.flatMap((holder) =>
      holder.holds.map((one) => one.what).filter((what) => byId.has(what)),
    ),
  );

  // The middle of the drawn titles: a holder steps away from it, so it lands
  // outside the cluster rather than back across the other marks.
  const middle =
    outlets.length === 0
      ? { x: 0, y: 0 }
      : {
          x: outlets.reduce((sum, one) => sum + one.x, 0) / outlets.length,
          y: outlets.reduce((sum, one) => sum + one.y, 0) / outlets.length,
        };

  const marks: HolderMark[] = [];

  for (const holder of holders) {
    if (under.has(holder.id)) continue;

    const holds: string[] = [];
    const through: Record<string, string[]> = {};

    const walk = (at: string, chain: string[]): void => {
      for (const { what } of byId.get(at)?.holds ?? []) {
        const next = byId.get(what);

        if (next !== undefined) {
          walk(what, [...chain, next.label]);

          continue;
        }

        if (!placed.has(what) || holds.includes(what)) continue;

        holds.push(what);
        through[what] = chain;
      }
    };

    walk(holder.id, []);

    if (holds.length === 0) continue;

    const at = holds.map((handle) => placed.get(handle)!);
    const share = holder.holds[0]?.share;
    const centre = {
      x: at.reduce((sum, one) => sum + one.x, 0) / at.length,
      y: at.reduce((sum, one) => sum + one.y, 0) / at.length,
    };

    // Away from the middle, or along a settled angle where it sits on the
    // middle, so two holders in that position do not land on each other.
    const away = { x: centre.x - middle.x, y: centre.y - middle.y };
    const far = Math.hypot(away.x, away.y);
    const turn = (marks.length * 2 * Math.PI) / 7;
    const step =
      far < 0.001
        ? { x: Math.cos(turn), y: Math.sin(turn) }
        : { x: away.x / far, y: away.y / far };

    marks.push({
      id: holder.id,
      label: holder.label,
      kind: holder.kind,
      ...(holder.wikipedia === undefined ? {} : { wikipedia: holder.wikipedia }),
      x:
        field === undefined
          ? centre.x + step.x * clearance
          : held(centre.x + step.x * clearance, HOLDER_MARK / 2, field.width - HOLDER_MARK / 2),
      y:
        field === undefined
          ? centre.y + step.y * clearance
          : held(centre.y + step.y * clearance, HOLDER_MARK / 2, field.height - HOLDER_MARK / 2),
      holds,
      through,
      ...(share === undefined ? {} : { share }),
    });
  }

  return marks;
};

/**
 * Every subject the titles a holder holds carried, the chain of companies
 * between walked through. One place, because the drawing and the table must
 * open the same thing for the same holder.
 */
export const subjectsHeldBy = (
  holders: Holder[],
  ties: { handle: string; to: number }[],
  id: string,
): number[] => {
  const titles = new Set(heldTitles(holders, id));

  return [...new Set(ties.filter((tie) => titles.has(tie.handle)).map((tie) => tie.to))];
};
