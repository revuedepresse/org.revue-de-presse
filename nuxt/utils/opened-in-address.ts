/**
 * What the address says the reader has opened on the map.
 *
 * A keyword travels as the word, not as the number the map gave it: the
 * number belongs to one drawing of one list, and an address outlives both.
 */
export type Opened = { kind: 'sujet' | 'presse' | 'detenteur'; name: string };

export const KINDS = ['sujet', 'presse', 'detenteur'] as const;

/** What to put in the address for what is open; nothing, when nothing is. */
export const addressOfOpened = (
  open: { key: string; label: string } | undefined,
): Opened | undefined => {
  if (open === undefined) return undefined;

  if (open.key.startsWith('sujet-')) return { kind: 'sujet', name: open.label };

  for (const kind of ['presse', 'detenteur'] as const) {
    if (open.key.startsWith(`${kind}-`)) return { kind, name: open.key.slice(kind.length + 1) };
  }

  return undefined;
};

/** What an address says is open, if it says anything this map understands. */
export const openedInAddress = (
  query: Record<string, unknown> | undefined,
): Opened | undefined => {
  for (const kind of KINDS) {
    const said = query?.[kind];

    if (typeof said === 'string' && said !== '') return { kind, name: said };
  }

  return undefined;
};

/** Which of the page's two parts an address is speaking to. */
export const partAddressed = (tab: unknown): 'plot' | 'table' =>
  tab === 'carte' ? 'plot' : 'table';
