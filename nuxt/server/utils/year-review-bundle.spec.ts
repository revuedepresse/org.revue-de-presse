import { describe, expect, it, vi, beforeEach } from 'vitest';

// useStorage is a Nitro global. The point of this module is that it reads the
// bundle through server assets rather than through node:fs, so the test
// substitutes the storage and asserts the key it asks for.
const store = new Map<string, unknown>();
const getItem = vi.fn(async (key: string) => store.get(key) ?? null);

vi.stubGlobal('useStorage', () => ({ getItem }));

const {
  forgetArtifacts,
  readYearReviewBundle,
  readComparisonGrid,
  readYearThemes,
  YEAR_THEMES_ASSET_KEY,
  readTopicMap,
  TOPIC_MAP_ASSET_KEY,
} = await import('./year-review-bundle');

describe('readYearReviewBundle', () => {
  beforeEach(() => {
    store.clear();
    forgetArtifacts();
    getItem.mockClear();
  });

  it('reads the bundle from the public server assets, by year and list', async () => {
    store.set('revue-de-l-annee/2026-coop-medias.json', { aggregate: { year: 2026 } });
    const bundle = await readYearReviewBundle({ year: 2026, list: 'medias-societaires-coop-medias' });
    expect(getItem).toHaveBeenCalledWith('revue-de-l-annee/2026-coop-medias.json');
    expect(bundle).toEqual({ aggregate: { year: 2026 } });
  });

  it('returns undefined for a key that is not there, rather than throwing', async () => {
    await expect(
      readYearReviewBundle({ year: 2027, list: 'presse-francaise' }),
    ).resolves.toBeUndefined();
  });

  it('parses a bundle stored as a string, which is how a built asset arrives', async () => {
    store.set('revue-de-l-annee/2025-fr.json', JSON.stringify({ aggregate: { year: 2025 } }));
    const bundle = await readYearReviewBundle({ year: 2025, list: 'presse-francaise' });
    expect(bundle).toEqual({ aggregate: { year: 2025 } });
  });

  it('returns undefined rather than throwing when the asset is not valid JSON', async () => {
    store.set('revue-de-l-annee/2025-fr.json', '{ not json');
    await expect(readYearReviewBundle({ year: 2025, list: 'presse-francaise' })).resolves.toBeUndefined();
  });
});

describe('readComparisonGrid', () => {
  beforeEach(() => {
    store.clear();
    forgetArtifacts();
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


describe('readYearThemes', () => {
  beforeEach(() => {
    store.clear();
    forgetArtifacts();
    getItem.mockClear();
  });

  it('reads one artifact for every list and both years', async () => {
    store.set(YEAR_THEMES_ASSET_KEY, { years: [2025, 2026], lists: [] });
    await expect(readYearThemes()).resolves.toEqual({ years: [2025, 2026], lists: [] });
    expect(getItem).toHaveBeenCalledWith('revue-de-l-annee/themes.json');
  });

  it('returns undefined when the artifact has not been built', async () => {
    await expect(readYearThemes()).resolves.toBeUndefined();
  });

  it('parses an artifact stored as a string, which is how a built asset arrives', async () => {
    store.set(YEAR_THEMES_ASSET_KEY, JSON.stringify({ years: [2025, 2026], lists: [] }));
    await expect(readYearThemes()).resolves.toEqual({ years: [2025, 2026], lists: [] });
  });

  it('returns undefined rather than throwing when the asset is not valid JSON', async () => {
    store.set(YEAR_THEMES_ASSET_KEY, '{ not json');
    await expect(readYearThemes()).resolves.toBeUndefined();
  });
});

describe('readTopicMap', () => {
  const map = { years: [2025, 2026], lists: [] };

  beforeEach(() => {
    store.clear();
    forgetArtifacts();
    getItem.mockClear();
  });

  it('reads one map for every list and both years', async () => {
    store.set(TOPIC_MAP_ASSET_KEY, map);
    await expect(readTopicMap()).resolves.toEqual(map);
    expect(getItem).toHaveBeenCalledWith('revue-de-l-annee/topic-map.json');
  });

  it('returns undefined when the map has not been built', async () => {
    await expect(readTopicMap()).resolves.toBeUndefined();
  });

  it('parses a map stored as a string, which is how a built asset arrives', async () => {
    store.set(TOPIC_MAP_ASSET_KEY, JSON.stringify(map));
    await expect(readTopicMap()).resolves.toEqual(map);
  });

  it('returns undefined rather than throwing when the asset is not valid JSON', async () => {
    store.set(TOPIC_MAP_ASSET_KEY, '{ not json');
    await expect(readTopicMap()).resolves.toBeUndefined();
  });
});

describe('an artifact read once', () => {
  beforeEach(() => {
    store.clear();
    forgetArtifacts();
    getItem.mockClear();
  });

  it('is not read again', async () => {
    store.set(YEAR_THEMES_ASSET_KEY, { years: [2025, 2026], lists: [] });
    const first = await readYearThemes();
    expect(await readYearThemes()).toBe(first);
    expect(getItem).toHaveBeenCalledTimes(1);
  });

  it('is merged once too', async () => {
    store.set(TOPIC_MAP_ASSET_KEY, { years: [2025, 2026], lists: [] });
    const first = await readTopicMap();
    expect(await readTopicMap()).toBe(first);
  });

  it('is asked for again while it is missing', async () => {
    expect(await readYearThemes()).toBeUndefined();
    store.set(YEAR_THEMES_ASSET_KEY, { years: [2025, 2026], lists: [] });
    expect(await readYearThemes()).toBeDefined();
  });
});
