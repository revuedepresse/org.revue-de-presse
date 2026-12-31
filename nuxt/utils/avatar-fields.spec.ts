import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { avatarAddress, repointed, AVATAR_KEYS, avatarsIn } from './avatar-fields';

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

describe('an avatar address', () => {
  const HELD = 'https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:abc/bafkreiold@jpeg';
  const NOW = 'https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:abc/bafkreinew@jpeg';

  it.each([HELD, HELD.replace('_thumbnail', ''), HELD.replace('@jpeg', '')])('is %s', (at) => {
    expect(avatarAddress(at)).toBe(at);
  });

  it.each([
    'https://evil.example/img/avatar/plain/did:plc:abc/x',
    `${NOW}","injected":"`,
    'h',
    undefined,
  ])('is not %j', (at) => {
    expect(avatarAddress(at)).toBeUndefined();
  });

  it('is replaced where it is the whole value, the file otherwise as it was', () => {
    const file = `{ "avatar":"${HELD}",\n  "text": "see ${HELD}" }\n`;
    expect(repointed(file, new Map([[HELD, NOW]]))).toBe(
      `{ "avatar":"${NOW}",\n  "text": "see ${HELD}" }\n`,
    );
  });
});
