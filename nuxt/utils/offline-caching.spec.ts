import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { sourcesOf } from '../../design-system/src/utils/sources';
import { PUBLISHER_LIST_IDS } from './publisher-lists';

const here = dirname(fileURLToPath(import.meta.url));
const read = (path: string): string => readFileSync(join(here, '..', path), 'utf8');

const worker = read('public/sw.js');
const avatars = PUBLISHER_LIST_IDS.flatMap((list) => sourcesOf(list).roster).map(({ avatar }) => avatar);

describe('what the worker keeps of another origin', () => {
  it('has avatars to keep in the first place', () => {
    expect(avatars.length).toBeGreaterThan(5);
  });

  it('recognises every avatar the sources page names', () => {
    const prefix = /AVATAR_PREFIX\s*=\s*'([^']+)'/.exec(worker)?.[1];

    expect(prefix, 'the worker names no avatar origin').toBeDefined();
    expect(avatars.filter((url) => !url.startsWith(prefix!))).toEqual([]);
  });

  it('stores an answer that origin gives without permission to read it', () => {
    expect(worker).toMatch(/answer\.type === 'opaque'/);
  });
});

describe('what the worker keeps of our own build', () => {
  it('keeps the manifest it is installed from, and the page for an address never visited', () => {
    const kept = /KEPT\s*=\s*\[([^\]]*)\]/.exec(worker)?.[1] ?? '';
    const manifest = readdirSync(join(here, '..', 'public')).find((name) => name.endsWith('.webmanifest'));
    const fallback = /FALLBACK\s*=\s*'([^']+)'/.exec(worker)?.[1];

    expect(manifest, 'no manifest in public/').toBeDefined();
    expect(kept).toContain(manifest!);
    expect(fallback).toBeDefined();
    expect(kept).toContain('FALLBACK');
  });

  // A host that redirects /offline to /offline/ hands back a response marked
  // redirected, which a browser refuses to show for a navigation. Storing what
  // arrived made the fallback unusable in production and nowhere else.
  it('re-makes what it keeps, so a redirect cannot poison the fallback', () => {
    expect(worker).toMatch(/new Response\(await answer\.blob\(\)/);
    expect(worker).not.toMatch(/addAll/);
  });

  it('serves what it kept, rather than only keeping it', () => {
    expect(worker).toMatch(/KEPT\.includes\(path\)/);
  });

  // The fallback is only ever reached with no network, so anything it draws has
  // to be in the cache before the reader needs it. Its picture was not: it is a
  // file of its own at the root, which no rule in planFor claims, so the page
  // came up with a broken image where the logo belongs.
  it('keeps everything the fallback page draws', () => {
    const kept = /KEPT\s*=\s*\[([^\]]*)\]/.exec(worker)?.[1] ?? '';
    const page = read('public/offline/index.html');
    const drawn = [...page.matchAll(/(?:src|href)="(\/[^"]+)"/g)]
      .map((mark) => mark[1]!)
      .filter((address) => /\.(?:svg|png|jpe?g|webp|gif|ico|css|js)$/.test(address));

    expect(drawn.length, 'the fallback page draws nothing').toBeGreaterThan(0);
    expect(drawn.filter((address) => !kept.includes(`'${address}'`))).toEqual([]);
  });

  it('serves that page only where the reader was going somewhere', () => {
    expect(worker).toMatch(/if \(navigating\)/);
  });

  // A cache version nothing rewrites is a cache nothing can retire: with BUILD
  // a constant, staleStores() never matched anything and a reader with no
  // network kept whatever shell was cached, however old.
  it('takes the build from its own address, so each deploy gets its own stores', () => {
    expect(worker).toMatch(/BUILD\s*=\s*new URL\(self\.location\.href\)\.searchParams\.get\('build'\)/);
    expect(worker, 'the build is hard-coded').not.toMatch(/^const BUILD = '[^']*';$/m);
  });

  it('names every store after the build, and drops the ones that are not this build', () => {
    const stores = [...worker.matchAll(/^const (?:PAGES|ASSETS|AVATARS|SHELL) = `([^`]+)`;$/gm)].map(
      (match) => match[1]!,
    );

    expect(stores).toHaveLength(4);
    expect(stores.filter((name) => !name.endsWith('-${BUILD}'))).toEqual([]);
    expect(worker).toMatch(/staleStores/);
  });
});
