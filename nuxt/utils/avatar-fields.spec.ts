import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { AVATAR_KEYS, avatarsIn } from './avatar-fields';

const ASSETS = join(__dirname, '../server/assets/revue-de-l-annee');

const assets = (): unknown[] =>
  readdirSync(ASSETS)
    .filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(readFileSync(join(ASSETS, name), 'utf8')) as unknown);

const keysNamingAnAvatar = (node: unknown, found: Set<string>): Set<string> => {
  if (Array.isArray(node)) {
    for (const one of node) keysNamingAnAvatar(one, found);

    return found;
  }
  if (node === null || typeof node !== 'object') return found;

  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (/avatar/i.test(key)) found.add(key);
    keysNamingAnAvatar(value, found);
  }

  return found;
};

describe('every field that carries an avatar is one the refresher reads', () => {
  it('knows every avatar-named key the stored lists use', () => {
    // A key the refresher does not read is a picture it never checks, which
    // is how a dead address survived a run that reported every one answering.
    const used = [...keysNamingAnAvatar(assets(), new Set())].toSorted();

    expect(used.filter((key) => !(AVATAR_KEYS as readonly string[]).includes(key))).toEqual([]);
  });

  it('gathers the address a title carries in its standing, not only in a post', () => {
    const gathered = new Map<string, Set<string>>();

    for (const one of assets()) {
      avatarsIn(one, (handle, avatar) => {
        gathered.set(handle, (gathered.get(handle) ?? new Set()).add(avatar));
      });
    }

    const theirs = [...(gathered.get('lavoixdunord.fr') ?? [])];

    expect(theirs.some((one) => one.includes('/img/avatar/plain/'))).toBe(true);
  });
});
