// The holdings behind the French titles the review carries, from the open
// dataset Le Monde diplomatique and Acrimed publish behind their map
// "Médias français, qui possède quoi ?".
//
//     pnpm tsx scripts/build-media-holders.ts <checkout of mdiplo/Medias_francais>
//
// The dataset is a set of edges between people, organisations and titles.
// The record this writes is holder-centric and keeps only what reaches a
// title the review carries, which is a small part of the whole.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { HolderKind, MediaHolder, Holding } from '../utils/media-holders';

const SOURCE = 'https://github.com/mdiplo/Medias_francais';
// The day the source itself last changed, which is what says how old the
// claims are. Read it from the upstream repository when re-importing.
const SOURCE_AS_OF = '2024-12-17';

// The page describing each holder, kept here rather than looked up on every
// build. Only where the title is the holder's own name, or a plain rename of
// it: a page reached through a redirect can describe something else entirely,
// and a page wrongly attached to a named person makes a claim about them.
const PAGES: Record<string, string> = JSON.parse(
  readFileSync(new URL('./media-holder-pages.json', import.meta.url), 'utf8'),
) as Record<string, string>;

/** The dataset's name for each handle the review carries. Titles it does not
 *  cover — the independent and alternative press, and the wire — are absent
 *  by the map's own stated choice, not by oversight. */
const TITLES: Record<string, string> = {
  'liberation.fr': 'Libération',
  'lemonde.fr': 'Le Monde',
  'franceculture.fr': 'France Culture',
  'artefr.bsky.social': 'Arte',
  'france24.com': 'France 24',
  'franceinfo.fr': 'France Info',
  'leparisien.fr': 'Le Parisien',
  'telerama.bsky.social': 'Télérama',
  'monde-diplomatique.fr': 'Le Monde diplomatique',
  'franceinter.fr': 'France Inter',
  'nouvelobs.com': 'L’Obs',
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
  'Fonds de Dotation pour une Presse Indépendante': 'non-profit',
  'Fonds pour l’indépendance de la presse': 'non-profit',
  'Les Augustins de l’Assomption': 'non-profit',
  'Fondation Varenne': 'non-profit',
  'Crédit mutuel': 'cooperative',
  'Crédit agricole': 'cooperative',
};

type Row = Record<string, string>;

const rows = (at: string): Row[] => {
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
  const from = process.argv[2];

  if (from === undefined) throw new Error('give the path of a checkout of the dataset');

  const at = (name: string): string => join(from, name);
  const people = new Set(rows(at('personnes.tsv')).map((row) => row['Nom'] ?? ''));

  const edges = [
    ...rows(at('organisation-media.tsv')),
    ...rows(at('personne-media.tsv')),
    ...rows(at('organisation-organisation.tsv')),
    ...rows(at('personne-organisation.tsv')),
  ];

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

        taken.push(stated === undefined ? { what: held } : { what: held, share: stated });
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
    if (name.startsWith('Famille ')) return 'family';

    return people.has(name) ? 'person' : 'group';
  };

  const carried = new Set(Object.keys(TITLES));
  const recorded = new Date().toISOString().slice(0, 10);
  const holders: MediaHolder[] = [...holds.entries()]
    .map(([name, what]) => ({
      id: slug(name),
      label: name,
      kind: kindOf(name),
      holds: what.map((one) => (carried.has(one.what) ? one : { ...one, what: slug(one.what) })),
      source: SOURCE,
      asOf: SOURCE_AS_OF,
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
