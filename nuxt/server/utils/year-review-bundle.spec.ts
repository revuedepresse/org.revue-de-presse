import { describe, expect, it, vi, beforeEach } from 'vitest';

// useStorage is a Nitro global. The point of this module is that it reads the
// bundle through server assets rather than through node:fs, so the test
// substitutes the storage and asserts the key it asks for.
const store = new Map<string, unknown>();
const getItem = vi.fn(async (key: string) => store.get(key) ?? null);

vi.stubGlobal('useStorage', () => ({ getItem }));

const { readYearReviewBundle } = await import('./year-review-bundle');

describe('readYearReviewBundle', () => {
  beforeEach(() => {
    store.clear();
    getItem.mockClear();
  });

  it('reads the bundle from the public server assets, by year and list', async () => {
    store.set('revue-de-l-annee/2026-coop-medias.json', { aggregate: { year: 2026 } });
    const bundle = await readYearReviewBundle({ year: 2026, list: 'coop-medias' });
    expect(getItem).toHaveBeenCalledWith('revue-de-l-annee/2026-coop-medias.json');
    expect(bundle).toEqual({ aggregate: { year: 2026 } });
  });

  it('returns undefined for a key that is not there, rather than throwing', async () => {
    await expect(
      readYearReviewBundle({ year: 2027, list: 'fr' }),
    ).resolves.toBeUndefined();
  });

  it('parses a bundle stored as a string, which is how a built asset arrives', async () => {
    store.set('revue-de-l-annee/2025-fr.json', JSON.stringify({ aggregate: { year: 2025 } }));
    const bundle = await readYearReviewBundle({ year: 2025, list: 'fr' });
    expect(bundle).toEqual({ aggregate: { year: 2025 } });
  });

  it('returns undefined rather than throwing when the asset is not valid JSON', async () => {
    store.set('revue-de-l-annee/2025-fr.json', '{ not json');
    await expect(readYearReviewBundle({ year: 2025, list: 'fr' })).resolves.toBeUndefined();
  });
});
