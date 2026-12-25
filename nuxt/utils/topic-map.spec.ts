import { describe, expect, it } from 'vitest';
import { buildTopicMap, type MapArticle } from './topic-map';

const article = (
  text: string,
  handle: string,
  day: string,
  engagement: number,
): MapArticle => ({ text, handle, day, engagement, list: 'fr' });

const input = {
  articles: [
    article('Bombardements sur Gaza, Israël poursuit', 'afp.com', '2026-03-02', 500),
    article('Gaza : le Hamas annonce un cessez-le-feu', 'lemonde.fr', '2026-03-03', 900),
    article('Grève des cheminots, syndicats mobilisés', 'humanite.fr', '2026-05-04', 300),
    article('Les syndicats appellent à la grève', 'politis.fr', '2026-05-05', 200),
  ],
  assignment: [0, 0, 1, 1],
  terms: [
    ['gaza', 'israël', 'bombardements'],
    ['grève', 'syndicats', 'cheminots'],
  ],
  positions: [
    [0, 0],
    [0.2, 0.1],
    [5, 5],
    [5.2, 5.1],
  ] as [number, number][],
};

describe('buildTopicMap', () => {
  const map = buildTopicMap(input);

  it('makes one region per cluster', () => {
    expect(map.regions).toHaveLength(2);
  });

  it('names a region by its distinctive terms until a better name arrives', () => {
    expect(map.regions[0]?.label).toBe('gaza, israël, bombardements');
  });

  it('counts the articles each region holds', () => {
    expect(map.regions[0]?.articles).toBe(2);
  });

  it('places a region at the middle of its articles', () => {
    // Scaled into the unit square: with two regions the nearer is 0 and the
    // further 1, and the order is what the projection gave.
    expect(map.regions[0]?.x).toBe(0);
    expect(map.regions[1]?.y).toBe(1);
  });

  it('quotes the most relayed article of the region', () => {
    expect(map.regions[0]?.headline?.quote).toContain('cessez-le-feu');
    expect(map.regions[0]?.headline?.handle).toBe('lemonde.fr');
  });

  it('links the quote to the day it ran', () => {
    expect(map.regions[0]?.headline?.href).toBe(
      '/2026-03-03/actualites-du-mardi-3-mars-2026',
    );
  });

  it('names the entities a region is about', () => {
    expect(map.regions[0]?.entities).toEqual(expect.arrayContaining(['Gaza']));
  });

  it('says when each region was busiest, so the map reads as a period', () => {
    expect(map.regions[0]?.from).toBe('2026-03-02');
    expect(map.regions[1]?.to).toBe('2026-05-05');
  });

  it('scales the positions into a unit square, so the page need not know the units', () => {
    const xs = map.regions.map((r) => r.x);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(1);
  });

  it('links two regions that share an entity', () => {
    const shared = buildTopicMap({
      ...input,
      articles: [
        article('Gaza bombardée', 'a.fr', '2026-03-02', 10),
        article('Gaza encore', 'b.fr', '2026-03-03', 10),
        article('Gaza et la grève des dockers', 'c.fr', '2026-05-04', 10),
        article('Les dockers en grève, Gaza en toile de fond', 'd.fr', '2026-05-05', 10),
      ],
    });
    expect(shared.edges.some((e) => e.from === 0 && e.to === 1)).toBe(true);
  });

  it('leaves unconnected regions unconnected', () => {
    expect(map.edges).toEqual([]);
  });

  it('reports how much of the corpus it placed', () => {
    expect(map.articles).toBe(4);
  });
});
