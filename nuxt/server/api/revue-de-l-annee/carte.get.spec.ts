import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  handing,
  nothing,
  refusing,
  serverGlobals,
  type Handler,
  type StubEvent,
} from '../../../test/nitro';

type ListName = 'presse-francaise' | 'us';

/** A keyword on the map, with what the handler works out about it. */
type Region = {
  id: number;
  label: string;
  articles: number;
  x: number;
  y: number;
  carriers?: number;
  years?: { year: number; articles: number }[];
};

type TopicMap = {
  years: [number, number];
  lists: { list: ListName; map: { articles: number; regions: Region[]; edges: unknown[] } }[];
};

type Post = { handle: string; text: string; at: string; likes: number; reposts: number };

type TopicPublications = {
  years: [number, number];
  posts: Post[];
  lists: { list: ListName; regions: Record<string, number[]> }[];
};

const map: TopicMap = {
  years: [2025, 2026],
  lists: [
    {
      list: 'presse-francaise',
      map: {
        articles: 4,
        regions: [
          { id: 0, label: 'gaza', articles: 3, x: 0.5, y: 0.5 },
          { id: 1, label: 'grève', articles: 1, x: 0.2, y: 0.2 },
        ],
        edges: [],
      },
    },
  ],
};

const publications: TopicPublications = {
  years: [2025, 2026],
  posts: [
    { handle: 'lemonde.fr', text: 'un', at: '2026-01-01T09:00:00', likes: 1, reposts: 1 },
    { handle: 'afp.com', text: 'deux', at: '2026-01-02T09:00:00', likes: 1, reposts: 1 },
    { handle: 'lemonde.fr', text: 'trois', at: '2026-01-03T09:00:00', likes: 1, reposts: 1 },
    { handle: 'humanite.fr', text: 'quatre', at: '2026-01-04T09:00:00', likes: 1, reposts: 1 },
  ],
  lists: [{ list: 'presse-francaise', regions: { '0': [0, 1, 2], '1': [3] } }],
};

beforeEach(() => {
  vi.resetModules();
  vi.doMock('../../utils/year-review-bundle', () => ({
    readTopicMap: async () => map,
    readTopicPublications: async () => publications,
  }));
  serverGlobals.defineEventHandler = (handler) => handler;
  serverGlobals.getQuery = (event: StubEvent) => event.__query ?? {};
  serverGlobals.setResponseHeader = () => {};
  serverGlobals.createError = (e) => refusing(e.statusMessage ?? 'err', e.statusCode);
});

afterEach(() => {
  vi.doUnmock('../../utils/year-review-bundle');
});

describe('the map served with the breadth of each keyword', () => {
  it('says how many titles carried each one', async () => {
    const handler = (await import('./carte.get')).default as Handler<TopicMap>;
    const served = await handing(handler, { ...nothing(), __query: { liste: 'presse-francaise' } });

    const regions = served.lists[0].map.regions;
    expect(regions.find((r) => r.id === 0)!.carriers).toBe(2);
    expect(regions.find((r) => r.id === 1)!.carriers).toBe(1);
  });

  it('serves the map even where the publications record is missing', async () => {
    vi.resetModules();
    vi.doMock('../../utils/year-review-bundle', () => ({
      readTopicMap: async () => map,
      readTopicPublications: async () => undefined,
    }));
    const handler = (await import('./carte.get')).default as Handler<TopicMap>;
    const served = await handing(handler, { ...nothing(), __query: { liste: 'presse-francaise' } });

    expect(served.lists[0].map.regions).toHaveLength(2);
    expect(served.lists[0].map.regions[0].carriers).toBeUndefined();
  });
});

// What the figure says a keyword holds is what pressing it lists.
describe('the map counts what says the keyword', () => {
  const saying: TopicPublications = {
    years: [2025, 2026],
    posts: [
      { handle: 'a.fr', text: 'à Gaza ce matin', at: '2026-01-01T09:00:00', likes: 1, reposts: 1 },
      { handle: 'b.fr', text: 'en Cisjordanie', at: '2026-01-02T09:00:00', likes: 1, reposts: 1 },
      { handle: 'c.fr', text: 'Gaza, un an après', at: '2025-01-03T09:00:00', likes: 1, reposts: 1 },
      { handle: 'd.fr', text: 'la grève des trains', at: '2026-01-04T09:00:00', likes: 1, reposts: 1 },
    ],
    lists: [{ list: 'presse-francaise', regions: { '0': [0, 1, 2], '1': [3] } }],
  };

  beforeEach(() => {
    vi.resetModules();
    vi.doMock('../../utils/year-review-bundle', () => ({
      readTopicMap: async () => map,
      readTopicPublications: async () => saying,
    }));
  });

  it('gives a keyword the number of publications that say it', async () => {
    const handler = (await import('./carte.get')).default as Handler<TopicMap>;
    const served = await handing(handler, { ...nothing(), __query: { liste: 'presse-francaise' } });
    const gaza = served.lists[0]!.map.regions.find((region) => region.id === 0)!;

    // Three are filed under it; the Cisjordanie one does not say the word.
    expect(gaza.articles, 'the keyword holds what says it').toBe(2);
    expect(gaza.years).toEqual([
      { year: 2025, articles: 1 },
      { year: 2026, articles: 1 },
    ]);
  });

  it('counts the ground once per publication, not once per keyword', async () => {
    const handler = (await import('./carte.get')).default as Handler<TopicMap>;
    const served = await handing(handler, { ...nothing(), __query: { liste: 'presse-francaise' } });
    expect(served.lists[0]!.map.articles, 'three publications say a keyword').toBe(3);
  });
});

describe('a list with no map of its own', () => {
  it('says it has none rather than drawing another list’s', async () => {
    const handler = (await import('./carte.get')).default as Handler<TopicMap>;

    // The map is of the French list; asking for the US one and being handed
    // this is worse than being handed nothing: the reader is told, under the
    // name they chose, what another list was reading.
    const served = await handing(handler, { ...nothing(), __query: { liste: 'us' } });

    expect(served.lists).toEqual([]);
  });
});
