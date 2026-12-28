// Ordering the table of keywords.
//
// The order it arrives in is the map's own, which answers "what moved most".
// A reader looking for one word wants the alphabet; a reader asking what the
// press dropped wants the change read from the steepest fall up.

export type SortKey = 'label' | 'delta';

type Sortable = { label: string; delta: number };

/**
 * A copy of the rows in the asked-for order, or the rows themselves when no
 * column was asked for — the map's order is a reading, not an accident, and
 * it is what the table opens on.
 */
export const sortedBy = <T extends Sortable>(
  rows: readonly T[],
  key: SortKey | undefined,
  ascending: boolean,
  locale: string,
): T[] => {
  if (key === undefined) return rows as T[];

  // numeric so covid2 reads before covid19, which spelling them out reverses.
  const words = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  const way = ascending ? 1 : -1;

  return [...rows].sort((one, other) =>
    key === 'label'
      ? way * words.compare(one.label, other.label)
      : way * (one.delta - other.delta) || words.compare(one.label, other.label),
  );
};
