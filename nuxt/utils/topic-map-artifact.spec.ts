import { describe, expect, it } from 'vitest';
import { buildTopicMapArtifact } from './topic-map-artifact';
import type { MapArticle } from './topic-map';
import { customEntityRecognizer } from './adapters/custom/entities';

const article = (
  text: string,
  handle: string,
  day: string,
  engagement: number,
  lists: MapArticle['lists'],
): MapArticle => ({ text, handle, day, engagement, lists });

const input = {
  recognizer: customEntityRecognizer,
  articles: [
    article('Gaza : le Hamas annonce un cessez-le-feu', 'lemonde.fr', '2025-03-02', 100, ['presse-francaise']),
    article('Bombardements sur Gaza, Israël poursuit', 'afp.com', '2026-03-03', 900, ['presse-francaise']),
    article('Grève des cheminots, syndicats mobilisés', 'humanite.fr', '2025-05-04', 300, [
      'medias-societaires-coop-medias',
    ]),
    article('Les syndicats appellent à la grève', 'politis.fr', '2026-05-05', 200, [
      'medias-societaires-coop-medias',
      'presse-francaise',
    ]),
  ],
  assignment: [0, 0, 1, 1],
  terms: [
    ['gaza', 'israël'],
    ['grève', 'syndicats'],
  ],
  positions: [
    [0, 0],
    [0.2, 0.1],
    [5, 5],
    [5.2, 5.1],
  ] as [number, number][],
  years: [2025, 2026] as [number, number],
};

describe('buildTopicMapArtifact', () => {
  const artifact = buildTopicMapArtifact(input);
  const fr = artifact.lists.find((entry) => entry.list === 'presse-francaise');
  const coop = artifact.lists.find((entry) => entry.list === 'medias-societaires-coop-medias');

  it('carries the years it compares', () => {
    expect(artifact.years).toEqual([2025, 2026]);
  });

  it('gives each list the articles that list ranked', () => {
    expect(fr?.map.articles).toBe(3);
    expect(coop?.map.articles).toBe(2);
  });

  it('leaves out a region a list never carried', () => {
    const only2025 = buildTopicMapArtifact({
      ...input,
      articles: input.articles.map((a, i) =>
        i < 2 ? a : { ...a, lists: ['medias-societaires-coop-medias'] as MapArticle['lists'] },
      ),
    });
    expect(only2025.lists.find((e) => e.list === 'presse-francaise')?.map.regions.map((r) => r.id)).toEqual([0]);
  });

  it('keeps a region in the same place in every list, so the map does not move', () => {
    const everywhere = buildTopicMapArtifact({
      ...input,
      articles: input.articles.map((a) => ({
        ...a,
        lists: ['presse-francaise', 'medias-societaires-coop-medias'] as MapArticle['lists'],
      })),
    });
    const here = everywhere.lists.find((e) => e.list === 'presse-francaise')?.map.regions ?? [];
    const there = everywhere.lists.find((e) => e.list === 'medias-societaires-coop-medias')?.map.regions ?? [];
    expect(here.map((r) => [r.id, r.x, r.y])).toEqual(there.map((r) => [r.id, r.x, r.y]));
  });

  it('places a region where the whole corpus put it, not where one list did', () => {
    // 'presse-francaise' holds one article of region 1, at the far corner of the projection.
    // Read alone its centre would be that corner, scaled to the middle of an
    // empty square; the shared layout keeps it at the corpus-wide extreme.
    expect(fr?.map.regions.find((r) => r.id === 1)?.y).toBe(1);
  });

  it('counts each year of a region within the list', () => {
    expect(fr?.map.regions[0]?.years).toEqual([
      expect.objectContaining({ year: 2025, articles: 1 }),
      expect.objectContaining({ year: 2026, articles: 1 }),
    ]);
  });
});
