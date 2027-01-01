// The files of the year review a script works on: the French edition's, or
// those of the edition it names.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PublicationRecord } from '../utils/topic-publications';

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), '../server/assets/revue-de-l-annee');

const named = (name: string, edition?: string): string =>
  join(ASSETS, edition === undefined ? `${name}.json` : `${name}.${edition}.json`);

export const editionAsked = (argv: readonly string[] = process.argv): string | undefined => {
  const at = argv.indexOf('--edition');

  return at === -1 ? undefined : argv[at + 1];
};

export const publicationsFile = (edition = editionAsked()): string =>
  named('topic-map-publications', edition);

export const twoPressesFile = (edition?: string): string => named('two-presses', edition);

export const publicationsIn = (edition?: string): PublicationRecord[] => {
  const at = named('topic-map-publications', edition);

  return existsSync(at) ? JSON.parse(readFileSync(at, 'utf8')).posts : [];
};
