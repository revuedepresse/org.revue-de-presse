import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

import { cachesToDiscard, mayReload, mayTakeOver, retireOfflineWorker, workerAddress } from './offline-worker';

const here = dirname(fileURLToPath(import.meta.url));
const worker = readFileSync(join(here, '..', 'public/sw.js'), 'utf8');

describe('knowing which stored things are ours', () => {
  it('claims every store the worker fills', () => {
    // Any build will do: what is checked is that a store named after one is
    // claimed, and the build itself now comes from the worker's address.
    const declared = [...worker.matchAll(/^const (?:PAGES|ASSETS|AVATARS|SHELL) = `([^`]+)`;$/gm)].map(
      (match) => match[1]!.replace('${BUILD}', '0123456789'),
    );

    expect(declared).toHaveLength(4);
    expect(cachesToDiscard(declared).sort()).toEqual([...declared].sort());
  });

  it('still claims the store the previous implementation left behind', () => {
    expect(cachesToDiscard(['workbox-precache-v2-https://example.org/'])).toHaveLength(1);
  });

  it('claims the precache, which workbox names after the origin', () => {
    expect(cachesToDiscard(['workbox-precache-v2-https://example.org/'])).toHaveLength(1);
  });

  it('leaves alone what it did not put there', () => {
    expect(cachesToDiscard(['some-other-app', 'images', 'rdp'])).toEqual([]);
  });
});

describe('taking back a worker the reader was given', () => {
  const hosts = (names: string[]) => {
    const unregistered: number[] = [];
    const deleted: string[] = [];

    return {
      unregistered,
      deleted,
      workers: {
        getRegistrations: async () => [0, 1].map((n) => ({
          unregister: async () => {
            unregistered.push(n);

            return true;
          },
        })),
      },
      caches: {
        keys: async () => names,
        delete: async (name: string) => {
          deleted.push(name);

          return true;
        },
      },
    };
  };

  it('unregisters every worker and removes only its own caches', async () => {
    const h = hosts(['rdp-pages', 'rdp-avatars', 'workbox-precache-v2-https://x/', 'someone-else']);
    await retireOfflineWorker(h.workers, h.caches);

    expect(h.unregistered).toEqual([0, 1]);
    expect(h.deleted.sort()).toEqual(['rdp-avatars', 'rdp-pages', 'workbox-precache-v2-https://x/']);
  });

  it('still unregisters where the browser offers no cache storage', async () => {
    const h = hosts([]);
    await retireOfflineWorker(h.workers, undefined);

    expect(h.unregistered).toEqual([0, 1]);
    expect(h.deleted).toEqual([]);
  });
});

describe('when a newer version may have the page', () => {
  it('waits until the reader is not looking', () => {
    expect(mayTakeOver('visible', true)).toBe(false);
    expect(mayTakeOver('hidden', true)).toBe(true);
  });

  it('does nothing where no version is ready', () => {
    expect(mayTakeOver('hidden', false)).toBe(false);
  });

  it('loads the page again once, and only unseen', () => {
    expect(mayReload('hidden', false)).toBe(true);
    expect(mayReload('hidden', true)).toBe(false);
    expect(mayReload('visible', false)).toBe(false);
  });
});

describe('the address the worker is registered from', () => {
  it('carries the build, so a deploy is a different script', () => {
    expect(workerAddress('0123456789abcdef0123456789abcdef01234567')).toBe(
      '/sw.js?build=0123456789abcdef0123456789abcdef01234567',
    );
  });

  it('is a different address for a different build', () => {
    expect(workerAddress('aaaaaaa')).not.toBe(workerAddress('bbbbbbb'));
  });

  it('asks for the plain script when there is no build to name', () => {
    expect(workerAddress('')).toBe('/sw.js');
    expect(workerAddress('   ')).toBe('/sw.js');
  });

  it('escapes what it puts in the query', () => {
    expect(workerAddress('a b&c')).toBe('/sw.js?build=a%20b%26c');
  });
});
