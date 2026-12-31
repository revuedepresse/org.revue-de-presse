import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { topicMapViewModel, TOPIC_MAP_VIEWBOX } from './topic-map-view-model';
import type { ReadMap } from './topic-map-as-read';

const region = (id: number, x: number, y: number, articles: number, label: string) => ({
  id,
  label,
  articles,
  x,
  y,
  from: '2025-01-01',
  to: '2026-12-01',
  years: [
    { year: 2025, articles: Math.floor(articles / 4), engagement: 100 },
    { year: 2026, articles: articles - Math.floor(articles / 4), engagement: 900 },
  ],
});

const map: ReadMap = {
  articles: 300,
  regions: [
    region(0, 0, 0, 200, 'gaza, israël'),
    region(1, 1, 1, 100, 'grève, syndicats'),
    region(2, 0.5, 0.5, 4, 'météo'),
  ],
  edges: [{ from: 0, to: 1, shared: ['Gaza', 'Israël'] }],
};

describe('a dot says how far a keyword travelled, not only how loud it was', () => {
  it('carries the number of titles the map was read with', () => {
    const view = topicMapViewModel(
      {
        articles: 10,
        regions: [
          { id: 0, label: 'gaza', articles: 10, x: 0.5, y: 0.5, carriers: 17 },
          { id: 1, label: 'grève', articles: 4, x: 0.2, y: 0.2 },
        ],
        edges: [],
      },
      [2025, 2026],
    );
    expect(view.dots[0]?.carriers).toBe(17);
  });

  it('says nothing rather than guessing when the record has no count', () => {
    const view = topicMapViewModel(
      { articles: 4, regions: [{ id: 1, label: 'grève', articles: 4, x: 0.2, y: 0.2 }], edges: [] },
      [2025, 2026],
    );
    expect(view.dots[0]?.carriers).toBeUndefined();
  });
});

describe('topicMapViewModel', () => {
  const view = topicMapViewModel(map, [2025, 2026]);

  it('keeps every dot inside the frame, whatever its radius', () => {
    const { width, height } = TOPIC_MAP_VIEWBOX;
    for (const dot of view.dots) {
      expect(dot.cx - dot.r).toBeGreaterThanOrEqual(0);
      expect(dot.cy - dot.r).toBeGreaterThanOrEqual(0);
      expect(dot.cx + dot.r).toBeLessThanOrEqual(width);
      expect(dot.cy + dot.r).toBeLessThanOrEqual(height);
    }
  });

  it('gives a region that carried twice as much twice the area, not twice the radius', () => {
    const big = view.dots.find((dot) => dot.id === 0);
    const small = view.dots.find((dot) => dot.id === 1);
    expect((big!.r / small!.r) ** 2).toBeCloseTo(2, 1);
  });

  it('draws a link between the places its two regions occupy', () => {
    const link = view.links[0];
    const from = view.dots.find((dot) => dot.id === 0);
    const to = view.dots.find((dot) => dot.id === 1);
    expect([link?.x1, link?.y1]).toEqual([from?.cx, from?.cy]);
    expect([link?.x2, link?.y2]).toEqual([to?.cx, to?.cy]);
  });

  it('reads the table widest first, so the eye starts where the year did', () => {
    expect(view.rows.map((row) => row.articles)).toEqual([200, 100, 4]);
  });

  it('states both years of a region and which way it moved', () => {
    const row = view.rows[0];
    expect(row?.years).toEqual([
      expect.objectContaining({ year: 2025, articles: 50 }),
      expect.objectContaining({ year: 2026, articles: 150 }),
    ]);
    expect(row?.direction).toBe('up');
  });

  it('calls a region that barely moved steady, so the arrows mean something', () => {
    const steady = topicMapViewModel(
      {
        ...map,
        regions: [
          {
            ...region(0, 0, 0, 100, 'gaza'),
            years: [
              { year: 2025, articles: 50 },
              { year: 2026, articles: 52 },
            ],
          },
        ],
      },
      [2025, 2026],
    );
    expect(steady.rows[0]?.direction).toBe('steady');
  });

  it('says how much of the year it placed, so the figure states its own ground', () => {
    expect(view.articles).toBe(300);
    expect(view.regions).toBe(3);
  });
});

describe('topicMapViewModel places the press among the subjects', () => {
  const withPress = {
    articles: 6,
    regions: [
      {
        id: 0,
        label: 'gaza',
        terms: ['gaza'],
        entities: [],
        articles: 3,
        x: 0,
        y: 0,
        from: '2025-03-05',
        to: '2025-03-07',
        outlets: [
          { handle: 'mediapart.fr', articles: 2 },
          { handle: 'afp.com', articles: 1 },
        ],
        years: [
          { year: 2025, articles: 3 },
          { year: 2026, articles: 0 },
        ],
      },
      {
        id: 1,
        label: 'grève',
        terms: ['grève'],
        entities: [],
        articles: 3,
        x: 1,
        y: 1,
        from: '2026-05-04',
        to: '2026-05-06',
        outlets: [
          { handle: 'humanite.fr', articles: 2 },
          { handle: 'afp.com', articles: 1 },
        ],
        years: [
          { year: 2025, articles: 0 },
          { year: 2026, articles: 3 },
        ],
      },
    ],
    edges: [],
    outlets: [
      {
        handle: 'afp.com',
        articles: 2,
        x: 0.5,
        y: 0.5,
        regions: [0, 1],
        avatar: 'https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:abc/x@jpeg',
      },
      { handle: 'mediapart.fr', articles: 2, x: 0, y: 0, regions: [0] },
      { handle: 'humanite.fr', articles: 2, x: 1, y: 1, regions: [1] },
    ],
  };

  const view = topicMapViewModel(withPress, [2025, 2026]);

  it('draws an outlet as a mark of its own, not as another subject', () => {
    expect(view.marks.map((mark) => mark.handle ?? mark.label)).toContain('afp.com');
    expect(view.dots.map((dot) => dot.label)).not.toContain('afp.com');
  });

  it('keeps every outlet inside the frame, as it keeps every subject', () => {
    for (const mark of view.marks) {
      expect(mark.cx).toBeGreaterThanOrEqual(0);
      expect(mark.cx).toBeLessThanOrEqual(TOPIC_MAP_VIEWBOX.width);
      expect(mark.cy).toBeGreaterThanOrEqual(0);
      expect(mark.cy).toBeLessThanOrEqual(TOPIC_MAP_VIEWBOX.height);
    }
  });

  it('joins each outlet to the subjects it carried', () => {
    const afp = view.ties.filter((tie) => tie.handle === 'afp.com');
    expect(afp.map((tie) => tie.to)).toEqual([0, 1]);
  });

  it('joins an outlet no subject names to the one it stands on', () => {
    const marooned = {
      ...withPress,
      // Carried the keyword, named by no subject: stands on the nearest.
      regions: withPress.regions.map((region) =>
        region.id === 1
          ? { ...region, outlets: [...region.outlets, { handle: 'ouest-france.fr', articles: 4 }] }
          : region,
      ),
      outlets: [
        ...withPress.outlets,
        { handle: 'ouest-france.fr', articles: 4, x: 0.95, y: 0.95, regions: [] },
      ],
    } as unknown as ReadMap;
    const drawn = topicMapViewModel(marooned, [2025, 2026]);
    const ties = drawn.ties.filter((tie) => tie.handle === 'ouest-france.fr');
    expect(ties.map((tie) => tie.to)).toEqual([1]);
  });

  it('says what an outlet no subject names stands on, so its card is not blank', () => {
    const marooned = {
      ...withPress,
      // Carried the keyword, named by no subject: stands on the nearest.
      regions: withPress.regions.map((region) =>
        region.id === 1
          ? { ...region, outlets: [...region.outlets, { handle: 'ouest-france.fr', articles: 4 }] }
          : region,
      ),
      outlets: [
        ...withPress.outlets,
        { handle: 'ouest-france.fr', articles: 4, x: 0.95, y: 0.95, regions: [] },
      ],
    } as unknown as ReadMap;
    const drawn = topicMapViewModel(marooned, [2025, 2026]);
    const mark = drawn.marks.find((entry) => entry.handle === 'ouest-france.fr');
    expect(mark?.subjects).toEqual(['grève']);
  });

  it('leaves no face on the map with nothing to join it to', () => {
    const marooned = {
      ...withPress,
      // Carried the keyword, named by no subject: stands on the nearest.
      regions: withPress.regions.map((region) =>
        region.id === 1
          ? { ...region, outlets: [...region.outlets, { handle: 'ouest-france.fr', articles: 4 }] }
          : region,
      ),
      outlets: [
        ...withPress.outlets,
        { handle: 'ouest-france.fr', articles: 4, x: 0.95, y: 0.95, regions: [] },
      ],
    } as unknown as ReadMap;
    const drawn = topicMapViewModel(marooned, [2025, 2026]);
    const joined = new Set(drawn.ties.map((tie) => tie.handle));
    expect(drawn.marks.filter((mark) => !joined.has(mark.handle))).toEqual([]);
  });

  it('draws a tie from the outlet’s own place to the subject’s', () => {
    const tie = view.ties.find((t) => t.handle === 'mediapart.fr');
    const gaza = view.dots.find((dot) => dot.id === 0);
    expect([tie?.x2, tie?.y2]).toEqual([gaza?.cx, gaza?.cy]);
  });

  it('carries the outlet’s face to the mark that stands for it', () => {
    const afp = view.marks.find((mark) => mark.handle === 'afp.com');
    expect(afp?.avatar).toBe('https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:abc/x@jpeg');
  });

  it('names, in each row, the press that carried the subject, with its face and its tally', () => {
    expect(view.rows[0]?.outlets).toEqual([
      { handle: 'mediapart.fr', articles: 2 },
      {
        handle: 'afp.com',
        articles: 1,
        avatar: 'https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:abc/x@jpeg',
      },
    ]);
  });

  it('names on each subject the press that carried it, so a dot says whose it is', () => {
    expect(view.dots.find((dot) => dot.id === 0)?.outlets).toEqual(['mediapart.fr', 'afp.com']);
  });

  it('names on each outlet the subjects it carried, so a face says what it covered', () => {
    expect(view.marks.find((mark) => mark.handle === 'afp.com')?.subjects).toEqual([
      'gaza',
      'grève',
    ]);
  });
});

describe('topicMapViewModel — families of subjects', () => {
  const grouped: ReadMap = {
    ...map,
    regions: [
      { ...region(0, 0, 0, 200, 'Gaza'), family: 0 },
      { ...region(1, 1, 1, 100, 'grève'), family: 1 },
      { ...region(2, 0.5, 0.5, 4, 'météo'), family: 0 },
    ],
    families: [
      { id: 0, label: 'guerre', articles: 204, subjects: [0, 2] },
      { id: 1, label: 'social', articles: 100, subjects: [1] },
    ],
  };
  const view = topicMapViewModel(grouped, [2025, 2026]);

  it('tells each dot which family it belongs to, so the drawing can ring them', () => {
    expect(view.dots.map((dot) => dot.family)).toEqual([0, 1, 0]);
  });

  it('gathers the rows under their family, widest family first', () => {
    expect(view.groups.map((group) => group.label)).toEqual(['guerre', 'social']);
    expect(view.groups[0]?.rows.map((row) => row.label)).toEqual(['Gaza', 'météo']);
  });

  it('adds up a family year by year, as the subjects under it read', () => {
    const [first, second] = view.groups[0]?.years ?? [];
    expect(first).toEqual({ year: 2025, articles: 51 });
    expect(second).toEqual({ year: 2026, articles: 153 });
    expect(view.groups[0]?.articles).toBe(204);
    expect(view.groups[0]?.direction).toBe('up');
  });

  it('measures a family\u2019s move on the scale of the other families', () => {
    expect(view.groups[0]?.delta).toBe(102);
    expect(view.groups[0]?.share).toBe(1);
    expect(view.groups[1]?.delta).toBe(50);
    expect(view.groups[1]?.share).toBeCloseTo(50 / 102);
  });

  it('leaves the groups empty when the map has no families', () => {
    expect(topicMapViewModel(map, [2025, 2026]).groups).toEqual([]);
  });
});

describe('topicMapViewModel — how a subject moved, at a glance', () => {
  const moved: ReadMap = {
    ...map,
    regions: [
      { ...region(0, 0, 0, 200, 'Gaza'), years: [
        { year: 2025, articles: 150 },
        { year: 2026, articles: 50 },
      ] },
      { ...region(1, 1, 1, 100, 'grève'), years: [
        { year: 2025, articles: 25 },
        { year: 2026, articles: 75 },
      ] },
      { ...region(2, 0.5, 0.5, 4, 'météo'), years: [
        { year: 2025, articles: 2 },
        { year: 2026, articles: 2 },
      ] },
    ],
  };
  const view = topicMapViewModel(moved, [2025, 2026]);
  const row = (label: string) => view.rows.find((entry) => entry.label === label);

  it('states what a subject gained or lost between the two years', () => {
    expect(row('Gaza')?.delta).toBe(-100);
    expect(row('grève')?.delta).toBe(50);
    expect(row('météo')?.delta).toBe(0);
  });

  it('measures each move against the widest move on the page', () => {
    expect(row('Gaza')?.share).toBe(1);
    expect(row('grève')?.share).toBe(0.5);
    expect(row('météo')?.share).toBe(0);
  });

  it('reads a year of silence as a whole loss rather than a division by nothing', () => {
    const gone = topicMapViewModel(
      {
        ...map,
        regions: [
          { ...region(0, 0, 0, 10, 'mémoire'), years: [
            { year: 2025, articles: 10 },
            { year: 2026, articles: 0 },
          ] },
        ],
      },
      [2025, 2026],
    );
    expect(gone.rows[0]?.delta).toBe(-10);
    expect(gone.rows[0]?.share).toBe(1);
  });
});

describe('topicMapViewModel — one year at a time', () => {
  const twoYears: ReadMap = {
    articles: 304,
    regions: [
      { ...region(0, 0, 0, 200, 'Gaza'), years: [
        { year: 2025, articles: 150 },
        { year: 2026, articles: 50 },
      ] },
      { ...region(1, 1, 1, 100, 'grève'), years: [
        { year: 2025, articles: 0 },
        { year: 2026, articles: 100 },
      ] },
      { ...region(2, 0.5, 0.5, 4, 'météo'), years: [
        { year: 2025, articles: 2 },
        { year: 2026, articles: 2 },
      ] },
    ],
    edges: [],
    outlets: [
      {
        handle: 'afp.com',
        articles: 300,
        x: 0.2,
        y: 0.2,
        regions: [0],
        years: [
          { year: 2025, articles: 120 },
          { year: 2026, articles: 180 },
        ],
      },
    ],
  };

  const only2025 = topicMapViewModel(twoYears, [2025, 2026], { only: 2025 });

  it('counts each subject on the year the reader asked for', () => {
    expect(only2025.dots.find((dot) => dot.label === 'Gaza')?.articles).toBe(150);
    expect(only2025.rows.find((row) => row.label === 'Gaza')?.articles).toBe(150);
  });

  it('leaves out a subject the year never carried, rather than drawing it faint', () => {
    expect(only2025.dots.find((dot) => dot.label === 'grève')).toBeUndefined();
    expect(only2025.rows.find((row) => row.label === 'grève')).toBeUndefined();
    expect(only2025.dots.find((dot) => dot.label === 'Gaza')).toBeDefined();
  });

  it('draws no link to a subject it left out', () => {
    const gone = only2025.dots.map((dot) => dot.id);
    for (const link of only2025.links) {
      expect(gone).toContain(link.from);
      expect(gone).toContain(link.to);
    }
    for (const tie of only2025.ties) expect(gone).toContain(tie.to);
  });

  it('orders the rows by the year on screen', () => {
    expect(topicMapViewModel(twoYears, [2025, 2026], { only: 2026 }).rows.map((row) => row.label))
      .toEqual(['grève', 'Gaza', 'météo']);
  });

  it('states what that year held, not what both years held', () => {
    expect(only2025.articles).toBe(152);
    expect(only2025.regions).toBe(2);
  });

  it('sizes a press mark on its own year', () => {
    expect(only2025.marks[0]?.articles).toBe(120);
  });

  it('reads both years when no year is asked for', () => {
    const both = topicMapViewModel(twoYears, [2025, 2026]);
    expect(both.articles).toBe(304);
    expect(both.rows[0]?.articles).toBe(200);
    expect(both.dots).toHaveLength(3);
  });
});

describe('the words a subject is matched on', () => {
  const map = {
    articles: 10,
    regions: [
      {
        id: 0,
        label: 'Paris',
        terms: ['france', 'français', 'paris'],
        articles: 10,
        x: 0.2,
        y: 0.3,
      },
      { id: 1, label: 'grève, syndicats', articles: 5, x: 0.6, y: 0.7 },
    ],
    edges: [],
  } as never;

  const view = topicMapViewModel(map, [2025, 2026]);

  it('hands the drawing and the table the three words it was clustered on', () => {
    expect(view.dots[0]?.keywords).toEqual(['france', 'français', 'paris']);
    expect(view.rows.find((row) => row.id === 0)?.keywords).toEqual([
      'france',
      'français',
      'paris',
    ]);
  });

  it('falls back on the words of the name when the map named none', () => {
    expect(view.dots[1]?.keywords).toEqual(['grève', 'syndicats']);
  });
});

describe('the tallies beside a count decompose that count', () => {
  const region = {
    id: 1,
    label: 'Gaza',
    articles: 9,
    x: 0.5,
    y: 0.5,
    years: [
      { year: 2025, articles: 6 },
      { year: 2026, articles: 3 },
    ],
    outlets: [
      {
        handle: 'a.fr',
        articles: 5,
        years: [
          { year: 2025, articles: 4 },
          { year: 2026, articles: 1 },
        ],
      },
      { handle: 'b.fr', articles: 2, years: [{ year: 2025, articles: 2 }] },
      { handle: 'c.fr', articles: 2, years: [{ year: 2026, articles: 2 }] },
    ],
  };
  const map = { articles: 9, regions: [region], edges: [] };

  it('tallies each title for the year on screen, not for both', () => {
    const view = topicMapViewModel(map, [2025, 2026], { only: 2025 });
    expect(view.rows[0]?.outlets).toEqual([
      { handle: 'a.fr', articles: 4 },
      { handle: 'b.fr', articles: 2 },
    ]);
    // c.fr carried nothing in 2025 and is not listed as carrying it.
    expect(view.rows[0]?.outlets.map((outlet) => outlet.handle)).not.toContain('c.fr');
  });

  it('says how many the shown titles leave out, so the tallies close', () => {
    const wide = {
      ...map,
      regions: [
        {
          ...region,
          // Two more titles in 2025, so the year holds eight.
          articles: 11,
          years: [
            { year: 2025, articles: 8 },
            { year: 2026, articles: 3 },
          ],
          outlets: [
            ...region.outlets,
            { handle: 'd.fr', articles: 1, years: [{ year: 2025, articles: 1 }] },
            { handle: 'e.fr', articles: 1, years: [{ year: 2025, articles: 1 }] },
          ],
        },
      ],
    };
    const view = topicMapViewModel(wide, [2025, 2026], { only: 2025 });
    const row = view.rows[0]!;
    const shown = row.outlets.slice(0, 3).reduce((sum, outlet) => sum + outlet.articles, 0);
    expect(shown + row.othersArticles).toBe(row.articles);
  });
});

describe('a title is drawn by what it carried of the keywords', () => {
  const map = {
    articles: 4,
    regions: [
      {
        id: 1,
        label: 'Gaza',
        articles: 4,
        x: 0.5,
        y: 0.5,
        years: [
          { year: 2025, articles: 3 },
          { year: 2026, articles: 1 },
        ],
        outlets: [
          {
            handle: 'carried.fr',
            articles: 4,
            years: [
              { year: 2025, articles: 3 },
              { year: 2026, articles: 1 },
            ],
          },
        ],
      },
    ],
    edges: [],
    outlets: [
      { handle: 'carried.fr', x: 0.2, y: 0.2, articles: 4, regions: [1] },
      // Filed beside the keyword by the clustering, but none of its posts
      // says the word, so it carried none of it.
      { handle: 'empty.fr', x: 0.8, y: 0.8, articles: 9, regions: [1] },
    ],
  };

  it('leaves out a title that carried none of them', () => {
    const view = topicMapViewModel(map, [2025, 2026]);
    expect(view.marks.map((mark) => mark.handle)).toEqual(['carried.fr']);
    expect(view.ties.every((tie) => tie.handle === 'carried.fr')).toBe(true);
  });

  it('leaves it out for the year on screen too', () => {
    const view = topicMapViewModel(map, [2025, 2026], { only: 2026 });
    expect(view.marks.map((mark) => mark.handle)).toEqual(['carried.fr']);
    expect(view.marks[0]?.articles).toBe(1);
  });
});

describe('a title is joined to what it actually carried', () => {
  const map = {
    articles: 5,
    regions: [
      {
        id: 1,
        label: 'Gaza',
        articles: 2,
        x: 0.2,
        y: 0.2,
        years: [{ year: 2026, articles: 2 }],
        outlets: [{ handle: 'wide.fr', articles: 2, years: [{ year: 2026, articles: 2 }] }],
      },
      {
        id: 2,
        label: 'climat',
        articles: 3,
        x: 0.8,
        y: 0.8,
        years: [{ year: 2026, articles: 3 }],
        outlets: [{ handle: 'other.fr', articles: 3, years: [{ year: 2026, articles: 3 }] }],
      },
    ],
    edges: [],
    // The clustering filed it beside "climat"; its publications say "Gaza".
    outlets: [{ handle: 'wide.fr', x: 0.7, y: 0.7, articles: 2, regions: [2] }],
  };

  it('opens the keywords its publications belong to, not the ones it sits near', () => {
    const view = topicMapViewModel(map, [2025, 2026], { only: 2026 });
    const mark = view.marks.find((one) => one.handle === 'wide.fr');
    expect(mark?.subjects).toEqual(['Gaza']);
    expect(view.ties.filter((tie) => tie.handle === 'wide.fr').map((tie) => tie.to)).toEqual([1]);
  });
});

describe('a title that carried nothing is not on the map at all', () => {
  it('draws no mark and no tie for a title no keyword lists as a carrier', () => {
    const map = {
      articles: 40,
      regions: [
        {
          id: 0,
          label: 'climat',
          terms: ['climat'],
          entities: [],
          articles: 20,
          x: 0.3,
          y: 0.3,
          from: '2026-01-01',
          to: '2026-12-01',
          outlets: [{ handle: 'reporterre.net', articles: 20 }],
          years: [{ year: 2026, articles: 20 }],
        },
        {
          id: 1,
          label: 'travail',
          terms: ['travail'],
          entities: [],
          articles: 20,
          x: 0.7,
          y: 0.7,
          from: '2026-01-01',
          to: '2026-12-01',
          outlets: [{ handle: 'reporterre.net', articles: 20 }],
          years: [{ year: 2026, articles: 20 }],
        },
      ],
      edges: [],
      outlets: [
        { handle: 'reporterre.net', articles: 40, x: 0.3, y: 0.3, regions: [0, 1] },
        // Counted by the clustering, named by no keyword's publications: a
        // press on it could only ever answer "nothing here".
        {
          handle: 'ouest-france.fr',
          articles: 12,
          years: [{ year: 2026, articles: 12 }],
          x: 0.95,
          y: 0.05,
          regions: [1],
        },
      ],
    } as unknown as ReadMap;

    const view = topicMapViewModel(map, [2025, 2026]);

    expect(view.marks.map((mark) => mark.handle)).toEqual(['reporterre.net']);
    expect(view.ties.every((tie) => tie.handle !== 'ouest-france.fr')).toBe(true);
  });
});

describe('who holds the titles the map draws', () => {
  const bare = {
    articles: 4,
    regions: [{ id: 1, label: 'grève', articles: 4, x: 0.2, y: 0.2 }],
    edges: [],
  };

  it('carries the record through to the drawing, where the map has one', () => {
    const holders = [
      {
        id: 'someone',
        label: 'Someone',
        kind: 'person' as const,
        holds: [{ what: 'lemonde.fr', share: 100 }],
        source: 'https://github.com/mdiplo/Medias_francais',
        asOf: '2024-12-17',
        recorded: '2026-12-29',
      },
    ];

    expect(topicMapViewModel({ ...bare, holders }, [2025, 2026]).holders).toEqual(holders);
  });

  it('carries none where the map records none', () => {
    expect(topicMapViewModel(bare, [2025, 2026]).holders).toBeUndefined();
  });
});

describe('every node the drawing is given stands inside the drawing', () => {
  // The subjects are recorded as fractions of the square and the outlets in
  // units of their own, and both were laid out with the fraction's formula,
  // so an outlet landed hundreds of units outside the frame. The simulation
  // moved it back on its first run, so the fault showed only before that: in
  // the served HTML, and wherever the simulation does not run.
  const recorded = JSON.parse(
    readFileSync(
      new URL('../server/assets/revue-de-l-annee/topic-map.json', import.meta.url),
      'utf8',
    ),
  ) as { lists: { list: string; map: ReadMap }[] };

  for (const list of recorded.lists) {
    it(`places every title of ${list.list} within the frame`, () => {
      const view = topicMapViewModel(list.map, [2025, 2026]);
      const outside = (view.marks ?? []).filter(
        (mark) =>
          mark.cx < 0 ||
          mark.cy < 0 ||
          mark.cx > TOPIC_MAP_VIEWBOX.width ||
          mark.cy > TOPIC_MAP_VIEWBOX.height,
      );

      expect(
        outside.map((mark) => `${mark.handle} at ${mark.cx.toFixed(0)},${mark.cy.toFixed(0)}`),
      ).toEqual([]);
    });
  }
});
