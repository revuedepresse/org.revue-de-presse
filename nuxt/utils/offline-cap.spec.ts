import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { createContext, runInContext } from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, '../public/sw.js'), 'utf8');

type Plan = { strategy: string; store: string };
type Internals = {
  planFor: (url: string, origin: string, navigating: boolean) => Plan;
  navigationKey: (url: string, origin: string) => string | undefined;
  put: (store: string, key: unknown, answer: unknown) => Promise<void>;
  MOST_KEPT: Record<string, number>;
};

// The worker is a script, not a module: run it with the globals it expects
// and hand back the functions under test, so this asserts what it does
// rather than what it says. A vm context inherits none of the host's
// globals, so the standard ones the script reads are named alongside the
// ones each test supplies. The script's completion value is the internals,
// which runInContext answers untyped — annotated here rather than asserted.
function load(globals: Record<string, unknown>): Internals {
  const context = createContext({ URL, Promise, Error, setTimeout, ...globals });
  const internals: Internals = runInContext(
    `${source}\n;({ planFor, navigationKey, put, MOST_KEPT })`,
    context,
  );
  return internals;
}

const ORIGIN = 'https://revue-de-presse.org';

const loadWithStore = (store: unknown) =>
  load({
    self: {
      location: { href: `${ORIGIN}/sw.js?build=test`, origin: ORIGIN },
      addEventListener: () => {},
    },
    caches: { open: async () => store },
    fetch: async () => {
      throw new Error('no network');
    },
    Response: { error: () => ({ type: 'error' }) },
  });

const worker = loadWithStore({ put: async () => undefined, keys: async () => [], delete: async () => true });

describe('what a navigation is kept under', () => {
  it('keeps a published address under its own path', () => {
    expect(worker.navigationKey(`${ORIGIN}/fr-FR/revue-de-l-annee-2026`, ORIGIN)).toBe(
      `${ORIGIN}/fr-FR/revue-de-l-annee-2026`,
    );
    // The French edition also answers unprefixed, by alias.
    expect(worker.navigationKey(`${ORIGIN}/revue-de-l-annee-2026`, ORIGIN)).toBe(
      `${ORIGIN}/revue-de-l-annee-2026`,
    );
  });

  it.each(['/', '/fr-FR', '/fr-FR/', '/en-US', '/en-US/'])('keeps the edition home at %s', (home) => {
    expect(worker.navigationKey(`${ORIGIN}${home}`, ORIGIN)).toBe(`${ORIGIN}${home}`);
    expect(worker.planFor(`${ORIGIN}${home}`, ORIGIN, true).store).not.toBe('');
  });

  it('strips the query parameters the page does not read', () => {
    expect(
      worker.navigationKey(
        `${ORIGIN}/fr-FR/revue-de-l-annee-2026?utm_source=newsletter&sujet=dessin&onglet=carte`,
        ORIGIN,
      ),
    ).toBe(`${ORIGIN}/fr-FR/revue-de-l-annee-2026?onglet=carte&sujet=dessin`);

    expect(
      worker.navigationKey(
        `${ORIGIN}/fr-FR/2026-12-11/actualites-du-jeudi-11-decembre-2026?utm_source=x&classement=fin-de-journee`,
        ORIGIN,
      ),
    ).toBe(`${ORIGIN}/fr-FR/2026-12-11/actualites-du-jeudi-11-decembre-2026?classement=fin-de-journee`);
  });

  it.each([
    '/fr-FR/revue-de-l-annee-2026/carte',
    '/fr-FR/revue-de-l-annee-2026/medias-societaires-coop-medias/carte/mois/2026-01/mot-clef/Macron',
    '/fr-FR/revue-de-l-annee-2026/sujets/mot-clef/d%C3%A9c%C3%A8s',
    '/en-US/year-in-review-2026/timeline/week/2026-11-02/keyword/court',
    '/fr-FR/revue-de-l-annee-2026/carte/par-famille/sans-actionnaires/mot-clef/Macron',
    '/en-US/year-in-review-2026/map/by-volume',
    '/en-US/year-in-review-2026/timeline/month',
  ])('keeps a view of the review at %s', (view) => {
    expect(worker.navigationKey(`${ORIGIN}${view}`, ORIGIN)).toBe(`${ORIGIN}${view}`);
  });

  it('names no key for an address the site does not publish', () => {
    expect(worker.navigationKey(`${ORIGIN}/studio/tiktok`, ORIGIN)).toBeUndefined();
    expect(worker.navigationKey(`${ORIGIN}/ce-n-existe-pas?x=1`, ORIGIN)).toBeUndefined();
    expect(worker.navigationKey(`${ORIGIN}/bluesky-callback`, ORIGIN)).toBeUndefined();
  });

  it('knows every shape of page the site publishes, in both editions', () => {
    const published = [
      '/fr-FR/2026-12-11/actualites-du-jeudi-11-decembre-2026',
      '/fr-FR/2026-12-11/actualites-du-jeudi-11-decembre-2026/classement/fin-de-journee',
      '/2026-12-11/actualites-du-jeudi-11-decembre-2026',
      '/en-US/2026-12-11/news-of-thursday-december-11-2026',
      '/en-US/2026-12-11/news-of-thursday-december-11-2026/top-10',
      '/fr-FR/revue-de-l-annee-2026',
      '/fr-FR/revue-de-l-annee-2026/coop-medias',
      '/fr-FR/revue-de-l-annee-2026/carte.md',
      '/en-US/year-in-review-2026',
      '/en-US/year-in-review-2026/coop-medias',
      '/fr-FR/en-direct',
      '/fr-FR/en-direct/coop-medias',
      '/en-direct/coop-medias',
      '/en-US/live',
      '/fr-FR/sources',
      '/fr-FR/sources/coop-medias',
      '/en-US/sources',
      '/fr-FR/accessibilite',
      '/accessibilite',
      '/fr-FR/lettre-quotidienne-coop-medias',
      '/en-US/accessibility',
      '/en-US/daily-newsletter',
      '/en-US/terms-of-use',
    ];

    for (const path of published) {
      expect(worker.navigationKey(`${ORIGIN}${path}`, ORIGIN), path).toBe(`${ORIGIN}${path}`);
    }
  });

  it('names no key for a shape the site does not publish', () => {
    const unpublished = [
      '/studio',
      '/studio/tiktok',
      '/api/highlights',
      '/fr-FR/2026-12-11',
      '/fr-FR/2026-12-11/actualites-du',
      '/en-GB/year-in-review-2026',
      '/fr-FR/revue-de-l-annee',
      '/fr-FR/revue-de-l-annee-2026/carte/extra/deep.md',
    ];

    for (const path of unpublished) {
      expect(worker.navigationKey(`${ORIGIN}${path}`, ORIGIN), path).toBeUndefined();
    }
  });

  it('plans a published navigation into the pages store, and any other into none', () => {
    const known = worker.planFor(`${ORIGIN}/fr-FR/revue-de-l-annee-2026?onglet=carte`, ORIGIN, true);
    expect(known.strategy).toBe('network-first');
    expect(known.store).toContain('rdp-pages');
    // The plan stays the two fields the fetch handler reads.
    expect(Object.keys(known).sort()).toEqual(['store', 'strategy']);

    expect(worker.planFor(`${ORIGIN}/studio/tiktok`, ORIGIN, true)).toEqual({
      strategy: 'network-first',
      store: '',
    });
    expect(worker.planFor(`${ORIGIN}/ce-n-existe-pas`, ORIGIN, true)).toEqual({
      strategy: 'network-first',
      store: '',
    });
  });

  it('still plans what a page reads into the pages store, query and all', () => {
    const plan = worker.planFor(`${ORIGIN}/api/highlights?startDate=2026-12-11`, ORIGIN, false);
    expect(plan.strategy).toBe('network-first');
    expect(plan.store).toContain('rdp-pages');
  });
});

describe('how much each store keeps', () => {
  it('drops the oldest entries once a put passes the store’s cap', async () => {
    const held = Array.from({ length: 130 }, (_, i) => `key-${i}`);
    const deleted: unknown[] = [];
    const store = {
      put: vi.fn(),
      keys: vi.fn(async () => held),
      delete: vi.fn(async (key: unknown) => {
        deleted.push(key);
        return true;
      }),
    };
    const capped = loadWithStore(store);
    const pages = `rdp-pages-test`;
    const most = capped.MOST_KEPT[pages] ?? 0;

    await capped.put(pages, 'key-new', { ok: true });

    expect(store.put).toHaveBeenCalledWith('key-new', { ok: true });
    // The pages store caps at 120: a hundred and thirty entries held, the
    // ten oldest go.
    expect(most).toBe(120);
    expect(deleted).toEqual(held.slice(0, held.length - most));
  });

  it('keeps every entry while the store is under its cap', async () => {
    const store = {
      put: vi.fn(),
      keys: vi.fn(async () => ['a', 'b', 'c']),
      delete: vi.fn(async () => true),
    };
    const capped = loadWithStore(store);

    await capped.put('rdp-pages-test', 'd', { ok: true });

    expect(store.delete).not.toHaveBeenCalled();
  });
});
