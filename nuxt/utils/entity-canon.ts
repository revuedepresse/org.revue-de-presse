// Folding the spellings of one thing into one entity.
//
// Extraction reads surface forms, and the press writes the same subject
// several ways: with and without its article, with and without its accent,
// by surname alone and in full. Left apart they split one node into four and
// make the graph look busier and thinner than it is.

import type { EntityRow } from './ports/entities';

const DETERMINERS = /^(?:l[ae]s?|l['’])\s*/iu;

const fold = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .replace(/['’-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// An outlet's handle against the name it writes under: lesjours.fr is
// "Les Jours", humanite.fr is "Humanité". Compared with the spacing and the
// accents taken out of both.
const handleKey = (handle: string): string =>
  fold(handle.replace(/\.(fr|com|org|net|media|ngo|eco|info|social|bsky)$/g, '')).replace(
    /\s/g,
    '',
  );

const merge = (into: EntityRow, from: EntityRow): EntityRow => {
  const seen = [...new Set([...into.seen, ...from.seen])].sort((a, b) => a - b);
  return { name: into.name, articles: seen.length, seen };
};

// Words that join a name's parts rather than extend it. "Donald Trump"
// extends "Trump"; "Bande de Gaza" is not a fuller name for "Gaza".
const CONNECTOR = /(?:^| )(?:de|des|du|d|la|le|les|van|von|a|au|aux|en|sur)(?: |$)/u;

export const canonicalise = (
  rows: EntityRow[],
  { outlets = [] }: { outlets?: string[] } = {},
): EntityRow[] => {
  const banned = new Set(outlets.map(handleKey));

  // Widest first, so the form the press used most becomes the label.
  const ranked = [...rows].sort((a, b) => b.articles - a.articles || a.name.localeCompare(b.name));

  // A determiner is only an article when the name without it is also used:
  // "La France" beside "France" is one country, but the "Le" of "Le Pen" is
  // part of the surname and no "Pen" is ever written.
  const present = new Set(ranked.map((row) => fold(row.name)));
  const bare = (name: string): string => {
    const stripped = name.replace(DETERMINERS, '').trim();
    return stripped && present.has(fold(stripped)) ? stripped : name;
  };

  const byKey = new Map<string, EntityRow>();
  for (const row of ranked) {
    const label = bare(row.name);
    const key = fold(label);
    const flat = key.replace(/\s/g, '');
    if (banned.has(flat) || banned.has(fold(row.name).replace(/\s/g, ''))) continue;

    const held = byKey.get(key);
    byKey.set(key, held ? merge(held, row) : { ...row, name: label });
  }

  // A surname takes its full name only when exactly one fuller name ends in
  // it, that fuller name only adds name-like words, and the press used it
  // about as often. Two candidates mean two people; a rare fuller form means
  // the short name is the subject and the long one an aside.
  const entries = [...byKey.entries()];
  const expansions = new Map<string, string>();
  for (const [key, row] of entries) {
    // Ambiguity is judged before reach: two Le Pens are two people whichever
    // of them the press wrote about more.
    const fuller = entries.filter(([other]) => {
      if (other === key || !other.endsWith(` ${key}`)) return false;
      return !CONNECTOR.test(other.slice(0, -(key.length + 1)));
    });
    if (fuller.length !== 1) continue;

    const [name, only] = fuller[0] as [string, EntityRow];
    if (only.articles >= row.articles * 0.5) expansions.set(key, name);
  }

  const out = new Map<string, EntityRow>();
  for (const [key, row] of entries) {
    const target = expansions.get(key) ?? key;
    const into = byKey.get(target) ?? row;
    const held = out.get(target);
    const base = held ?? { ...into, articles: 0, seen: [] };
    out.set(target, merge({ ...base, name: into.name }, row));
  }

  return [...out.values()].sort(
    (a, b) => b.articles - a.articles || a.name.localeCompare(b.name),
  );
};
