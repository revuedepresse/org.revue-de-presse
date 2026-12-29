// Who holds a title. A holding is a graph, not a list: an entry may hold
// titles, other entries, or both, and a title is often held several steps
// away from the name a reader would recognise.

export type HolderKind =
  | 'person'
  | 'family'
  | 'group'
  | 'public'
  | 'cooperative'
  | 'non-profit'
  | 'employees';

export type MediaHolder = {
  id: string;
  label: string;
  kind: HolderKind;
  /** Outlet handles and other holder ids, in the record's own order. */
  holds: string[];
  /** Where the claim was read. */
  source: string;
  /** The day it was read, ISO-8601. */
  recorded: string;
};

const refuse = (why: string): never => {
  throw new Error(why);
};

/** The titles an entry holds, directly or through the entries it holds. */
export const heldBy = (holders: MediaHolder[], id: string): string[] => {
  const byId = new Map(holders.map((holder) => [holder.id, holder]));
  const titles: string[] = [];
  const seen = new Set<string>();

  const walk = (at: string): void => {
    if (seen.has(at)) return;

    seen.add(at);

    for (const held of byId.get(at)?.holds ?? []) {
      if (byId.has(held)) {
        walk(held);

        continue;
      }

      if (!titles.includes(held)) titles.push(held);
    }
  };

  walk(id);

  return titles;
};

/** Every chain of entries that reaches a title, each from the top down. */
export const pathTo = (holders: MediaHolder[], handle: string): string[][] => {
  const byId = new Map(holders.map((holder) => [holder.id, holder]));
  const held = new Set(holders.flatMap((holder) => holder.holds.filter((one) => byId.has(one))));
  const chains: string[][] = [];

  const walk = (at: string, sofar: string[]): void => {
    const holder = byId.get(at);

    if (holder === undefined) return;

    const taken = [...sofar, at];

    if (holder.holds.includes(handle)) chains.push(taken);

    for (const next of holder.holds) if (byId.has(next)) walk(next, taken);
  };

  for (const holder of holders) if (!held.has(holder.id)) walk(holder.id, []);

  return chains.sort((one, other) => other.length - one.length);
};

const KINDS: HolderKind[] = [
  'person',
  'family',
  'group',
  'public',
  'cooperative',
  'non-profit',
  'employees',
];

/**
 * The record, checked against the titles the review carries. Every claim
 * names where it came from, every holding reaches something that exists,
 * and nothing holds itself however far around the graph.
 */
export const holdersAsRead = (raw: MediaHolder[], handles: string[]): MediaHolder[] => {
  const ids = new Set(raw.map((holder) => holder.id));
  const known = new Set(handles);

  for (const holder of raw) {
    if (holder.id === '') refuse('a holder with no id');
    if (holder.label === '') refuse(`${holder.id} has no label`);
    if (!KINDS.includes(holder.kind)) refuse(`${holder.id} is of no known kind: ${holder.kind}`);
    if (holder.source.trim() === '') refuse(`${holder.id} names no source for its holding`);
    if (holder.recorded.trim() === '') refuse(`${holder.id} does not say when it was read`);
    if (holder.holds.length === 0) refuse(`${holder.id} holds nothing`);

    for (const held of holder.holds) {
      if (ids.has(held) || known.has(held)) continue;

      refuse(`${holder.id} holds ${held}, which is neither a holder nor a title carried here`);
    }
  }

  const standing = new Set<string>();
  const done = new Set<string>();
  const byId = new Map(raw.map((holder) => [holder.id, holder]));

  const walk = (at: string): void => {
    if (done.has(at)) return;
    if (standing.has(at)) refuse(`${at} holds itself, by way of ${[...standing].join(' → ')}`);

    standing.add(at);

    for (const held of byId.get(at)?.holds ?? []) if (byId.has(held)) walk(held);

    standing.delete(at);
    done.add(at);
  };

  for (const holder of raw) walk(holder.id);

  return raw;
};
