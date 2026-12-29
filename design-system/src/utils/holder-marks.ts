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

export type Holding = { what: string; share?: number };

export type Holder = {
  id: string;
  label: string;
  kind: HolderKind;
  holds: Holding[];
  source: string;
  recorded: string;
};

export type PlacedOutlet = { handle: string; x: number; y: number };

export type HolderMark = {
  id: string;
  label: string;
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

export const holderMarks = (holders: Holder[], outlets: PlacedOutlet[]): HolderMark[] => {
  const byId = new Map(holders.map((holder) => [holder.id, holder]));
  const placed = new Map(outlets.map((outlet) => [outlet.handle, outlet]));
  const under = new Set(
    holders.flatMap((holder) =>
      holder.holds.map((one) => one.what).filter((what) => byId.has(what)),
    ),
  );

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

    marks.push({
      id: holder.id,
      label: holder.label,
      kind: holder.kind,
      x: at.reduce((sum, one) => sum + one.x, 0) / at.length,
      y: at.reduce((sum, one) => sum + one.y, 0) / at.length,
      holds,
      through,
      ...(share === undefined ? {} : { share }),
    });
  }

  return marks;
};
