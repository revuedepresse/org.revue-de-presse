import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

type Manifest = { version: string; dependencies?: Record<string, string> };

const manifestAt = (directory: string): Manifest =>
  JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));

// pnpm lays what a package depends on beside the package itself.
const besides = (directory: string, owner: string, name: string): string =>
  realpathSync(join(directory, ...owner.split('/').map(() => '..'), name));

/**
 * The aliases the package at the end of `path` imports others through, for
 * Nitro's `traceAlias`: where the server build copies each one, and the name
 * it has to be found under as well. Each step of `path` depends on the next.
 */
export const aliasesImportedBy = (modules: string, path: string[]): Record<string, string> => {
  let owner = path[0];
  if (owner === undefined) return {};
  let directory = realpathSync(join(modules, owner));
  for (const next of path.slice(1)) {
    directory = besides(directory, owner, next);
    owner = next;
  }

  const aliases: Record<string, string> = {};
  for (const [alias, asked] of Object.entries(manifestAt(directory).dependencies ?? {})) {
    const real = /^npm:(@?[^@]+)@/.exec(asked)?.[1];
    if (real === undefined) continue;
    const { version } = manifestAt(besides(directory, owner, alias));
    aliases[`.nitro/${real}@${version}`] = alias;
  }
  return aliases;
};
