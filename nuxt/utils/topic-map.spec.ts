import { describe, expect, it } from 'vitest';
import { buildTopicMap, type MapArticle } from './topic-map';

const article = (
  text: string,
  handle: string,
  day: string,
  engagement: number,
): MapArticle => ({ text, handle, day, engagement, lists: ['fr'] });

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

  it('links two regions that share more than one subject', () => {
    const shared = buildTopicMap({
      ...input,
      articles: [
        article('Gaza bombardée, Israël poursuit', 'a.fr', '2026-03-02', 10),
        article('Gaza encore, Israël aussi', 'b.fr', '2026-03-03', 10),
        article('Gaza et la grève des dockers, Israël en toile de fond', 'c.fr', '2026-05-04', 10),
        article('Les dockers en grève, Gaza et Israël au loin', 'd.fr', '2026-05-05', 10),
      ],
    });
    expect(shared.edges.some((e) => e.from === 0 && e.to === 1)).toBe(true);
  });

  it('ignores a pair that shares a single subject, which is usually a country', () => {
    const thin = buildTopicMap({
      ...input,
      articles: [
        article('Gaza bombardée', 'a.fr', '2026-03-02', 10),
        article('Gaza encore', 'b.fr', '2026-03-03', 10),
        article('Gaza et la grève des dockers', 'c.fr', '2026-05-04', 10),
        article('Les dockers en grève, Gaza en toile de fond', 'd.fr', '2026-05-05', 10),
      ],
    });
    expect(thin.edges).toEqual([]);
  });

  it('keeps a region to its strongest links, so the map does not become a mesh', () => {
    const subject = (n: number) =>
      `Gaza, Israël, Cisjordanie, Liban et le sujet ${n} selon l'ONU`;
    const many = buildTopicMap({
      articles: Array.from({ length: 12 }, (_, i) =>
        article(subject(i % 6), `o${i}.fr`, '2026-03-02', 10),
      ),
      assignment: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5],
      terms: Array.from({ length: 6 }, (_, i) => [`t${i}`]),
      positions: Array.from({ length: 12 }, (_, i) => [i, i] as [number, number]),
    });
    const degree = new Map<number, number>();
    for (const edge of many.edges) {
      degree.set(edge.from, (degree.get(edge.from) ?? 0) + 1);
      degree.set(edge.to, (degree.get(edge.to) ?? 0) + 1);
    }
    expect(many.edges.length).toBeGreaterThan(0);
    expect(Math.max(...degree.values())).toBeLessThanOrEqual(3);
  });

  it('leaves unconnected regions unconnected', () => {
    expect(map.edges).toEqual([]);
  });

  it('reports how much of the corpus it placed', () => {
    expect(map.articles).toBe(4);
  });
});

describe('buildTopicMap across two years', () => {
  const twoYears = {
    articles: [
      article('Gaza : le Hamas annonce un cessez-le-feu', 'lemonde.fr', '2025-03-02', 100),
      article('Bombardements sur Gaza, Israël poursuit', 'afp.com', '2026-03-03', 900),
      article('Grève des cheminots, syndicats mobilisés', 'humanite.fr', '2025-05-04', 300),
      article('Les syndicats appellent à la grève', 'politis.fr', '2026-05-05', 200),
    ],
    assignment: [0, 0, 1, 1],
    terms: input.terms,
    positions: input.positions,
    years: [2025, 2026] as [number, number],
  };
  const map = buildTopicMap(twoYears);

  it('counts each year of a region separately', () => {
    expect(map.regions[0]?.years).toEqual([
      expect.objectContaining({ year: 2025, articles: 1 }),
      expect.objectContaining({ year: 2026, articles: 1 }),
    ]);
  });

  it('sums the engagement each year drew, which is what the widths compare', () => {
    expect(map.regions[0]?.years?.[1]?.engagement).toBe(900);
  });

  it('quotes each year with its own most relayed article', () => {
    expect(map.regions[0]?.years?.[0]?.headline?.handle).toBe('lemonde.fr');
    expect(map.regions[0]?.years?.[1]?.headline?.handle).toBe('afp.com');
  });

  it('reports a year the region was silent in as empty, not missing', () => {
    const oneYear = buildTopicMap({
      ...twoYears,
      articles: twoYears.articles.map((a) => ({ ...a, day: a.day.replace('2025', '2026') })),
    });
    expect(oneYear.regions[0]?.years?.[0]).toEqual(
      expect.objectContaining({ year: 2025, articles: 0, engagement: 0 }),
    );
  });

  it('leaves the years out when no comparison was asked for', () => {
    expect(map.regions[0]?.articles).toBe(2);
    expect(buildTopicMap(input).regions[0]?.years).toBeUndefined();
  });
});

describe('buildTopicMap keeps what a region was made of', () => {
  const crowded = {
    articles: [
      article('Gaza : le Hamas annonce un cessez-le-feu', 'lemonde.fr', '2025-03-02', 100),
      article('Gaza, deuxième jour de bombardements', 'afp.com', '2025-03-03', 900),
      article('Gaza : l’aide humanitaire bloquée', 'politis.fr', '2025-03-04', 500),
      article('Gaza : une trêve fragile', 'mediapart.fr', '2025-03-05', 700),
      article('Gaza : les hôpitaux à bout', 'humanite.fr', '2025-03-06', 300),
      article('Gaza : un convoi pris pour cible', 'liberation.fr', '2025-03-07', 200),
      article('Gaza : la Cour internationale saisie', 'bonpote.com', '2025-03-08', 50),
    ],
    assignment: [0, 0, 0, 0, 0, 0, 0],
    terms: [['gaza']],
    positions: [
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
    ] as [number, number][],
    years: [2025, 2026] as [number, number],
  };
  const map = buildTopicMap(crowded);
  const first = map.regions[0]?.years?.[0];

  it('keeps the year’s publications, most relayed first', () => {
    expect(first?.publications?.map((p) => p.handle)).toEqual([
      'afp.com',
      'mediapart.fr',
      'politis.fr',
      'humanite.fr',
      'liberation.fr',
    ]);
  });

  it('caps the list, because the artifact is shipped to every reader', () => {
    expect(first?.publications).toHaveLength(5);
  });

  it('gives each publication what the weeks give theirs: a quote, a source and its day', () => {
    expect(first?.publications?.[0]).toEqual({
      quote: 'Gaza, deuxième jour de bombardements',
      handle: 'afp.com',
      day: '2025-03-03',
      href: '/2025-03-03/actualites-du-lundi-3-mars-2025',
    });
  });

  it('leaves a year with nothing in it no list at all', () => {
    expect(map.regions[0]?.years?.[1]?.publications).toBeUndefined();
  });
});

describe('buildTopicMap points at the posts themselves', () => {
  const withUri = {
    articles: [
      {
        ...article('Gaza : une trêve fragile', 'mediapart.fr', '2025-03-05', 700),
        uri: 'at://did:plc:abc/app.bsky.feed.post/3xyz',
      },
      article('Gaza : les hôpitaux à bout', 'humanite.fr', '2025-03-06', 300),
    ],
    assignment: [0, 0],
    terms: [['gaza']],
    positions: [
      [0, 0],
      [0, 0],
    ] as [number, number][],
    years: [2025, 2026] as [number, number],
  };
  const first = buildTopicMap(withUri).regions[0]?.years?.[0];

  it('links a publication to the post a reader can open', () => {
    expect(first?.publications?.[0]?.href).toBe('https://bsky.app/profile/did:plc:abc/post/3xyz');
  });

  it('keeps the day page for a record that carries no post address', () => {
    expect(first?.publications?.[1]?.href).toBe('/2025-03-06/actualites-du-jeudi-6-mars-2025');
  });
});
