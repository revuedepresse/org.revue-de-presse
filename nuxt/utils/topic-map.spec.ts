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

describe('buildTopicMap reconnects the subjects with the outlets that carried them', () => {
  const press = {
    articles: [
      article('Gaza : une trêve fragile', 'mediapart.fr', '2025-03-05', 700),
      article('Gaza : les hôpitaux à bout', 'mediapart.fr', '2025-03-06', 300),
      article('Gaza : un convoi visé', 'afp.com', '2025-03-07', 200),
      article('Grève des cheminots', 'humanite.fr', '2026-05-04', 300),
      article('Les syndicats appellent', 'humanite.fr', '2026-05-05', 200),
      article('Grève : le trafic', 'afp.com', '2026-05-06', 100),
    ],
    assignment: [0, 0, 0, 1, 1, 1],
    terms: [['gaza'], ['grève']],
    positions: [
      [0, 0],
      [0, 0],
      [0, 0],
      [10, 10],
      [10, 10],
      [10, 10],
    ] as [number, number][],
    years: [2025, 2026] as [number, number],
  };
  const map = buildTopicMap(press);

  it('names the outlets a region was carried by, the widest first', () => {
    expect(map.regions[0]?.outlets).toEqual([
      { handle: 'mediapart.fr', articles: 2 },
      { handle: 'afp.com', articles: 1 },
    ]);
  });

  it('gives each outlet a place of its own, among the subjects it covered', () => {
    const afp = map.outlets?.find((outlet) => outlet.handle === 'afp.com');
    expect(afp?.articles).toBe(2);
    // One article in each region, so it sits between them.
    expect(afp?.x).toBeCloseTo(0.5, 5);
    expect(afp?.y).toBeCloseTo(0.5, 5);
  });

  it('puts an outlet that wrote on one subject alone on that subject', () => {
    const mediapart = map.outlets?.find((outlet) => outlet.handle === 'mediapart.fr');
    expect([mediapart?.x, mediapart?.y]).toEqual([0, 0]);
  });

  it('joins each outlet to the regions it carried', () => {
    expect(map.outlets?.find((o) => o.handle === 'afp.com')?.regions).toEqual([0, 1]);
    expect(map.outlets?.find((o) => o.handle === 'humanite.fr')?.regions).toEqual([1]);
  });

  it('counts an outlet’s year as it counts a region’s', () => {
    const humanite = map.outlets?.find((o) => o.handle === 'humanite.fr');
    expect(humanite?.years).toEqual([
      { year: 2025, articles: 0 },
      { year: 2026, articles: 2 },
    ]);
  });
});

describe('buildTopicMap ties an outlet only where it carried the subject', () => {
  // One outlet writes once on a subject another outlet wrote five times on.
  const lopsided = {
    articles: [
      ...Array.from({ length: 5 }, (_, i) =>
        article(`Gaza ${i}`, 'mediapart.fr', `2025-03-0${i + 1}`, 100),
      ),
      ...Array.from({ length: 5 }, (_, i) =>
        article(`Gaza bis ${i}`, 'afp.com', `2025-04-0${i + 1}`, 100),
      ),
      ...Array.from({ length: 5 }, (_, i) =>
        article(`Gaza ter ${i}`, 'liberation.fr', `2025-05-0${i + 1}`, 100),
      ),
      ...Array.from({ length: 5 }, (_, i) =>
        article(`Gaza qua ${i}`, 'humanite.fr', `2025-06-0${i + 1}`, 100),
      ),
      article('Gaza, un mot', 'bonpote.com', '2025-07-01', 10),
    ],
    assignment: Array.from({ length: 21 }, () => 0),
    terms: [['gaza']],
    positions: Array.from({ length: 21 }, () => [0, 0]) as [number, number][],
    years: [2025, 2026] as [number, number],
  };
  const map = buildTopicMap(lopsided);

  it('leaves out the outlet that wrote once where four wrote five times', () => {
    const occasional = map.outlets?.find((outlet) => outlet.handle === 'bonpote.com');
    expect(occasional?.regions).toEqual([]);
    expect(occasional?.articles).toBe(1);
  });

  it('ties the outlets the region names, and only those', () => {
    const named = (map.regions[0]?.outlets ?? []).map((outlet) => outlet.handle);
    const tied = (map.outlets ?? [])
      .filter((outlet) => outlet.regions.includes(0))
      .map((outlet) => outlet.handle);
    expect([...tied].sort()).toEqual([...named].sort());
  });
});

describe('buildTopicMap gives each outlet its face', () => {
  const withFaces = {
    articles: [
      {
        ...article('Gaza : une trêve', 'mediapart.fr', '2025-03-05', 700),
        avatar: 'https://cdn.bsky.app/img/avatar/plain/did:plc:abc/bafkrei1@jpeg',
      },
      article('Gaza : les hôpitaux', 'humanite.fr', '2025-03-06', 300),
    ],
    assignment: [0, 0],
    terms: [['gaza']],
    positions: [
      [0, 0],
      [0, 0],
    ] as [number, number][],
    years: [2025, 2026] as [number, number],
  };
  const map = buildTopicMap(withFaces);

  it('carries the small copy of the avatar, not the full one', () => {
    expect(map.outlets?.find((o) => o.handle === 'mediapart.fr')?.avatar).toBe(
      'https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:abc/bafkrei1@jpeg',
    );
  });

  it('leaves an outlet the collector has no face for without one', () => {
    expect(map.outlets?.find((o) => o.handle === 'humanite.fr')?.avatar).toBeUndefined();
  });
});
