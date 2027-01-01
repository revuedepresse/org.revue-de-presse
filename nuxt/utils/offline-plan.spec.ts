import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createContext, runInContext } from 'node:vm';

// The worker is a file the browser loads whole, not a module this build can
// import, so it is read and run here with the globals a worker has. That is
// what lets its decisions be tested as decisions rather than as text.
const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, '..', 'public', 'sw.js'), 'utf8');

type Plan = { strategy: string; store: string };
type Lookup = { url: string; options?: { ignoreSearch?: boolean } };
type Worker = {
  planFor(url: string, origin: string, navigating: boolean): Plan;
  staleStores(names: string[]): string[];
  fromNetwork(request: { url: string }, store: string, navigating: boolean): Promise<unknown>;
};

// A commit stamp, as CI reports it: the worker keeps build assets only when
// its own address carries one (see the unversioned cases below).
const STAMP = 'c0ffee1234abcd';

const load = (
  kept: (lookup: Lookup) => unknown = () => undefined,
  href = `https://revue-de-presse.org/sw.js?build=${STAMP}`,
  pages: { url: string }[] = [],
): { worker: Worker; asked: Lookup[] } => {
  const asked: Lookup[] = [];
  const context = createContext({
    self: {
      addEventListener: () => undefined,
      // The worker stamps its stores from the build in its own address.
      location: {
        origin: 'https://revue-de-presse.org',
        href,
      },
    },
    caches: {
      open: async () => ({ put: async () => undefined, keys: async () => pages, match: async (page: { url: string }) => page }),
      match: async (request: { url: string } | string, options?: { ignoreSearch?: boolean }) => {
        const lookup = {
          url: typeof request === 'string' ? request : request.url,
          ...(options ? { options } : {}),
        };
        asked.push(lookup);
        return kept(lookup);
      },
      keys: async () => [],
    },
    fetch: async () => {
      throw new Error('no network');
    },
    Response: { error: () => ({ type: 'error' }) },
    setTimeout,
    Promise,
    Error,
    URL,
  });
  runInContext(`${source}\n;globalThis.__worker = { planFor, staleStores, fromNetwork };`, context);
  return { worker: (context as { __worker: Worker }).__worker, asked };
};

const worker = load().worker;
const ORIGIN = 'https://revue-de-presse.org';

describe('what the worker does with each kind of address', () => {
  it('keeps a commit-stamped build’s own assets for good', () => {
    expect(worker.planFor(`${ORIGIN}/_nuxt/entry.abc123.js`, ORIGIN, false).strategy).toBe(
      'cache-first',
    );
  });

  it('asks the network first for a page, so a reader sees today’s', () => {
    expect(worker.planFor(`${ORIGIN}/revue-de-l-annee-2026`, ORIGIN, true)).toEqual({
      strategy: 'network-first',
      store: expect.stringContaining('rdp-pages'),
    });
  });

  it('asks the network first for what a page reads, the review’s figures included', () => {
    expect(worker.planFor(`${ORIGIN}/api/revue-de-l-annee/deux-presses`, ORIGIN, false).strategy).toBe(
      'network-first',
    );
    expect(
      worker.planFor(`${ORIGIN}/api/revue-de-l-annee/carte/publications?liste=fr`, ORIGIN, false)
        .strategy,
    ).toBe('network-first');
  });

  it('keeps the resized pictures with the faces', () => {
    expect(worker.planFor(`${ORIGIN}/.netlify/images?url=a&w=400`, ORIGIN, false)).toEqual({
      strategy: 'cache-first',
      store: expect.stringContaining('rdp-avatars'),
    });
  });

  it('keeps the outlet faces the review draws, which never change under their address', () => {
    expect(worker.planFor('https://cdn.bsky.app/img/avatar/plain/did:plc:a/x@jpeg', ORIGIN, false)).toEqual({
      strategy: 'cache-first',
      store: expect.stringContaining('rdp-avatars'),
    });
  });

  it('leaves another origin’s page alone', () => {
    expect(worker.planFor('https://bsky.app/profile/a/post/b', ORIGIN, true).strategy).toBe('pass');
  });
});

describe('what the worker shows a reader with no network', () => {
  it('shows the page it kept, even when the address carries a reading', async () => {
    const page = { kept: 'the review' };
    const { worker: offline, asked } = load((lookup) =>
      lookup.options?.ignoreSearch === true ? page : undefined,
    );
    const answer = await offline.fromNetwork(
      { url: `${ORIGIN}/revue-de-l-annee-2026?onglet=sujets&liste=coop-medias` },
      'rdp-pages-v1',
      true,
    );
    // The reading and the list are the page's state, not another page: a
    // shared address must not fall through to the offline notice when the
    // page itself is right there.
    expect(answer).toBe(page);
    expect(asked.some((lookup) => lookup.options?.ignoreSearch === true)).toBe(true);
  });

  it('shows any page it kept of a review for every view of that review', async () => {
    const review = { url: `${ORIGIN}/fr-FR/revue-de-l-annee-2026` };
    const others = [
      { url: `${ORIGIN}/fr-FR/revue-de-l-annee-2025` },
      { url: `${ORIGIN}/en-US/year-in-review-2026/map` },
      { url: `${ORIGIN}/fr-FR/revue-de-l-annee-2026.md` },
    ];
    const at = `${ORIGIN}/fr-FR/revue-de-l-annee-2026/carte/mois/2026-01/mot-clef/Macron`;
    const fallback = { kept: 'the offline page' };
    const offline = (pages: { url: string }[]) =>
      load((lookup) => (lookup.url === '/offline' ? fallback : undefined), undefined, pages).worker;

    expect(await offline([review, ...others]).fromNetwork({ url: at }, 'rdp-pages-v1', true)).toBe(review);
    expect(await offline(others).fromNetwork({ url: at }, 'rdp-pages-v1', true)).toBe(fallback);
  });

  it('still shows the offline page where nothing of that address was kept', async () => {
    const fallback = { kept: 'the offline page' };
    const { worker: offline } = load((lookup) => (lookup.url === '/offline' ? fallback : undefined));
    const answer = await offline.fromNetwork(
      { url: `${ORIGIN}/revue-de-l-annee-2026` },
      'rdp-pages-v1',
      true,
    );
    expect(answer).toBe(fallback);
  });
});

describe('what the worker drops when a build replaces it', () => {
  // Stores are stamped with the build that opened them, so every store of
  // another build is stale and nobody else's is touched.
  it('drops its own stores from other builds and nothing else', () => {
    expect(
      worker.staleStores([
        `rdp-pages-${STAMP}`,
        'rdp-pages-an-older-build',
        'someone-elses-cache',
      ]),
    ).toEqual(['rdp-pages-an-older-build']);
  });
});

describe('what the worker keeps has an end', () => {
  const stored = async (store: string, addresses: string[]): Promise<string[]> => {
    const kept: string[] = [];
    const context = createContext({
      self: {
        addEventListener: () => undefined,
        location: {
          origin: 'https://revue-de-presse.org',
          href: 'https://revue-de-presse.org/sw.js?build=test',
        },
      },
      caches: {
        match: async () => undefined,
        open: async () => ({
          put: async (request: { url: string }) => {
            const at = kept.indexOf(request.url);
            if (at !== -1) kept.splice(at, 1);
            kept.push(request.url);
          },
          keys: async () => kept.map((url) => ({ url })),
          delete: async (request: { url: string }) => {
            kept.splice(kept.indexOf(request.url), 1);
            return true;
          },
        }),
      },
      fetch: async () => ({ ok: true, clone: () => ({}) }),
      URL,
      setTimeout,
    });
    runInContext(source, context);
    const ask = store.startsWith('rdp-pages') ? 'fromNetwork' : 'fromStore';
    for (const url of addresses) {
      await runInContext(`${ask}(${JSON.stringify({ url })}, '${store}', true)`, context);
    }
    return kept;
  };

  it.each(['rdp-pages-test', 'rdp-assets-test', 'rdp-avatars-test'])(
    'and %s drops what it kept first',
    async (store) => {
      const addresses = Array.from({ length: 600 }, (_, i) => `https://revue-de-presse.org/${i}`);
      const kept = await stored(store, addresses);
      expect(kept.length).toBeLessThan(600);
      expect(kept.length).toBeGreaterThan(50);
      expect(kept.at(-1)).toBe(addresses.at(-1));
      expect(kept).not.toContain(addresses[0]);
    },
  );
});

describe('what a worker without a commit stamp does', () => {
  // No stamp means no per-build stores: a dev server ('unstamped') and a
  // local build ('unknown') reuse one store name across every change, so
  // keeping build assets there would serve old code until the caches were
  // cleared by hand. Such a worker lets the network answer for them.
  for (const href of [
    'https://revue-de-presse.org/sw.js',
    'https://revue-de-presse.org/sw.js?build=unknown',
  ]) {
    it(`lets the network answer for build assets: ${href}`, () => {
      const { worker: unversioned } = load(() => undefined, href);
      expect(unversioned.planFor(`${ORIGIN}/_nuxt/entry.abc123.js`, ORIGIN, false)).toEqual({
        strategy: 'pass',
        store: '',
      });
    });
  }

  it('still asks the network first for a page', () => {
    const { worker: unversioned } = load(() => undefined, 'https://revue-de-presse.org/sw.js');
    expect(unversioned.planFor(`${ORIGIN}/revue-de-l-annee-2026`, ORIGIN, true).strategy).toBe(
      'network-first',
    );
  });

  it('still keeps the outlet faces, which never change under their address', () => {
    const { worker: unversioned } = load(() => undefined, 'https://revue-de-presse.org/sw.js');
    expect(
      unversioned.planFor('https://cdn.bsky.app/img/avatar/plain/did:plc:a/x@jpeg', ORIGIN, false)
        .strategy,
    ).toBe('cache-first');
  });
});
