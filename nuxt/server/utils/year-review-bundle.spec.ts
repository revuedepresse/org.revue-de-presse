import { describe, expect, it, vi, beforeEach } from 'vitest';

// useStorage is a Nitro global. The point of this module is that it reads the
// bundle through server assets rather than through node:fs, so the test
// substitutes the storage and asserts the key it asks for.
const store = new Map<string, unknown>();
const getItem = vi.fn(async (key: string) => store.get(key) ?? null);

vi.stubGlobal('useStorage', () => ({ getItem }));

const {
  readYearReviewBundle,
  readComparisonGrid,
  readConstellation,
  CONSTELLATION_ASSET_KEY,
  readWeekReview,
  WEEK_REVIEW_ASSET_KEY,
} = await import('./year-review-bundle');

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

describe('readComparisonGrid', () => {
  beforeEach(() => {
    store.clear();
    getItem.mockClear();
  });

  it('reads the one grid the pair of years shares', async () => {
    // One asset, not one per page: every year-review page shows the same
    // grid and marks its own cell in it.
    store.set('revue-de-l-annee/comparison-grid.json', { years: [2025, 2026], cells: [] });
    const grid = await readComparisonGrid();
    expect(getItem).toHaveBeenCalledWith('revue-de-l-annee/comparison-grid.json');
    expect(grid).toEqual({ years: [2025, 2026], cells: [] });
  });

  it('returns undefined when the generator has not written it yet', async () => {
    await expect(readComparisonGrid()).resolves.toBeUndefined();
  });

  it('parses a grid stored as a string, which is how a built asset arrives', async () => {
    store.set(
      'revue-de-l-annee/comparison-grid.json',
      JSON.stringify({ years: [2025, 2026], cells: [] }),
    );
    await expect(readComparisonGrid()).resolves.toEqual({ years: [2025, 2026], cells: [] });
  });
});

describe('readConstellation', () => {
  beforeEach(() => {
    store.clear();
    getItem.mockClear();
  });

  it('reads one artifact for every list and both years', async () => {
    store.set(CONSTELLATION_ASSET_KEY, { years: [2025, 2026], lists: [] });
    const constellation = await readConstellation();
    expect(getItem).toHaveBeenCalledWith('revue-de-l-annee/constellation.json');
    expect(constellation).toEqual({ years: [2025, 2026], lists: [] });
  });

  it('returns undefined when the artifact has not been built', async () => {
    await expect(readConstellation()).resolves.toBeUndefined();
  });

  it('parses an artifact stored as a string, which is how a built asset arrives', async () => {
    store.set(CONSTELLATION_ASSET_KEY, JSON.stringify({ years: [2025, 2026], lists: [] }));
    await expect(readConstellation()).resolves.toEqual({ years: [2025, 2026], lists: [] });
  });

  it('returns undefined rather than throwing when the asset is not valid JSON', async () => {
    store.set(CONSTELLATION_ASSET_KEY, '{ not json');
    await expect(readConstellation()).resolves.toBeUndefined();
  });
});

describe('readWeekReview', () => {
  beforeEach(() => {
    store.clear();
    getItem.mockClear();
  });

  it('reads one artifact for every list and both years', async () => {
    store.set(WEEK_REVIEW_ASSET_KEY, { years: [2025, 2026], lists: [] });
    await expect(readWeekReview()).resolves.toEqual({ years: [2025, 2026], lists: [] });
    expect(getItem).toHaveBeenCalledWith('revue-de-l-annee/weeks.json');
  });

  it('returns undefined when the artifact has not been built', async () => {
    await expect(readWeekReview()).resolves.toBeUndefined();
  });

  it('parses an artifact stored as a string, which is how a built asset arrives', async () => {
    store.set(WEEK_REVIEW_ASSET_KEY, JSON.stringify({ years: [2025, 2026], lists: [] }));
    await expect(readWeekReview()).resolves.toEqual({ years: [2025, 2026], lists: [] });
  });

  it('returns undefined rather than throwing when the asset is not valid JSON', async () => {
    store.set(WEEK_REVIEW_ASSET_KEY, '{ not json');
    await expect(readWeekReview()).resolves.toBeUndefined();
  });
});
