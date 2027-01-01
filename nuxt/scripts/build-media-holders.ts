// The holdings behind the French titles the review carries, transcribed from
// the map Le Monde diplomatique and Acrimed publish, "Médias français, qui
// possède quoi ?".
//
//     pnpm tsx scripts/build-media-holders.ts
//
// Each edition under scripts/media-holders/ is a set of edges between people,
// organisations and titles. The record this writes is holder-centric and
// keeps only what reaches a title the review carries, which is a small part
// of the whole.

import { readFileSync, writeFileSync } from 'node:fs';
import type { HolderKind, MediaHolder, Holding } from '../utils/media-holders';

type Edition = {
  file: string;
  /** Where a reader can check the claim. */
  source: string;
  /** The day the source itself was last revised. */
  asOf: string;
};

/** Newest first. An older edition holds only the holdings the newer one
 *  leaves out without contradicting them. */
const EDITIONS: Edition[] = [
  {
    file: '2027-01.tsv',
    source: 'https://www.monde-diplomatique.fr/cartes/PPA',
    asOf: '2027-01-01',
  },
  {
    file: '2024-12.tsv',
    source: 'https://github.com/mdiplo/Medias_francais',
    asOf: '2024-12-17',
  },
];

// The page describing each holder, kept here rather than looked up on every
// build. Only where the title is the holder's own name, or a plain rename of
// it: a page reached through a redirect can describe something else entirely,
// and a page wrongly attached to a named person makes a claim about them.
const PAGES: Record<string, string> = JSON.parse(
  readFileSync(new URL('./media-holder-pages.json', import.meta.url), 'utf8'),
) as Record<string, string>;

/** The map's name for each handle the review carries. Titles it does not
 *  cover — the independent and alternative press, and the wire — are absent
 *  by the map's own stated choice, not by oversight. */
const TITLES: Record<string, string> = {
  'liberation.fr': 'Libération',
  'lemonde.fr': 'Le Monde',
  'franceculture.fr': 'France Culture',
  'artefr.bsky.social': 'Arte',
  'france24.com': 'France 24',
  'rfi.fr': 'RFI',
  'franceinfo.fr': 'France Info',
  'leparisien.fr': 'Le Parisien',
  'telerama.bsky.social': 'Télérama',
  'monde-diplomatique.fr': 'Le Monde diplomatique',
  'franceinter.fr': 'France Inter',
  'nouvelobs.com': 'Le Nouvel Obs',
  'la-croix.com': 'La Croix',
  'courrierinter.bsky.social': 'Courrier international',
  'sudouest.fr': 'Sud Ouest',
  'lavoixdunord.fr': 'La Voix du Nord',
  'bfmtv.com': 'BFM TV',
  'lefigaro.fr': 'Le Figaro',
  'lexpress.fr': 'L’Express',
  'lepoint.fr': 'Le Point',
  'lesechosfr.bsky.social': 'Les Échos',
  'numerama.com': 'Numerama',
  'huffingtonpost.fr': 'HuffPost',
};

/** What a holder is, where the name alone does not say. */
const KINDS: Record<string, HolderKind> = {
  'République française': 'public',
  'Länder de République fédérale d’Allemagne': 'public',
  'ARD / ZDF': 'public',
  'Fonds pour l’indépendance de la presse': 'non-profit',
  'Les Augustins de l’Assomption': 'non-profit',
  'Fondation Varenne': 'non-profit',
  'Crédit Mutuel': 'cooperative',
};

type Row = Record<string, string>;

const rows = (at: URL): Row[] => {
  const [head, ...rest] = readFileSync(at, 'utf8').replace(/\r/g, '').trim().split('\n');
  const names = (head ?? '').split('\t');

  return rest.map((line) => {
    const cells = line.split('\t');

    return Object.fromEntries(names.map((name, at) => [name, cells[at] ?? ''])) as Row;
  });
};

const slug = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const share = (stated: string): number | undefined => {
  const read = Number.parseFloat(stated.replace('%', '').replace(',', '.'));

  return Number.isFinite(read) && read > 0 ? Math.round(read * 100) / 100 : undefined;
};

const main = (): void => {
  const editionOf = new Map<string, Edition>();
  const edges = EDITIONS.flatMap((edition) => {
    const read = rows(new URL(`./media-holders/${edition.file}`, import.meta.url));

    for (const edge of read) {
      const origin = edge['origine'] ?? '';

      if (!editionOf.has(origin)) editionOf.set(origin, edition);
    }

    return read;
  });
  const natureOf = new Map(edges.map((edge) => [edge['origine'], edge['nature']]));

  const handleOf = new Map(Object.entries(TITLES).map(([handle, name]) => [name, handle]));
  const into = new Map<string, Row[]>();

  for (const edge of edges) {
    const held = into.get(edge['cible'] ?? '') ?? [];

    held.push(edge);
    into.set(edge['cible'] ?? '', held);
  }

  // Only what reaches a title the review carries is kept: the dataset covers
  // the whole French press and most of it is beside the point here.
  const holds = new Map<string, Holding[]>();
  const seen = new Set<string>();

  const climb = (name: string): void => {
    const held = handleOf.get(name) ?? name;

    for (const edge of into.get(name) ?? []) {
      const origin = edge['origine'] ?? '';
      const step = `${origin}→${name}`;

      const taken = holds.get(origin) ?? [];
      const already = taken.some((one) => one.what === held);

      if (!already) {
        const stated = share(edge['valeur'] ?? '');

        taken.push({
          what: held,
          ...(stated === undefined ? {} : { share: stated }),
          ...(edge['qualificatif'] === 'finance' ? { tie: 'finance' as const } : {}),
        });
        holds.set(origin, taken);
      }

      if (seen.has(step)) continue;

      seen.add(step);
      climb(origin);
    }
  };

  for (const name of Object.values(TITLES)) climb(name);

  const kindOf = (name: string): HolderKind => {
    if (KINDS[name] !== undefined) return KINDS[name];
    if (natureOf.get(name) === 'famille') return 'family';

    return natureOf.get(name) === 'personne' ? 'person' : 'group';
  };

  const carried = new Set(Object.keys(TITLES));
  const recorded = new Date().toISOString().slice(0, 10);
  const holders: MediaHolder[] = [...holds.entries()]
    .map(([name, what]) => ({
      id: slug(name),
      label: name,
      kind: kindOf(name),
      holds: what.map((one) => (carried.has(one.what) ? one : { ...one, what: slug(one.what) })),
      source: editionOf.get(name)!.source,
      asOf: editionOf.get(name)!.asOf,
      ...(PAGES[name] === undefined ? {} : { wikipedia: PAGES[name] }),
      recorded,
    }))
    .sort((one, other) => one.id.localeCompare(other.id));

  writeFileSync(
    'server/assets/revue-de-l-annee/media-holders.json',
    `${JSON.stringify(holders, null, 2)}\n`,
  );

  process.stdout.write(`${holders.length} holders over ${Object.keys(TITLES).length} titles\n`);
};

main();
