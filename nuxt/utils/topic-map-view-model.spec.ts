import { describe, expect, it } from 'vitest';
import { topicMapViewModel, TOPIC_MAP_VIEWBOX } from './topic-map-view-model';
import type { TopicMap } from './topic-map';

const region = (id: number, x: number, y: number, articles: number, label: string) => ({
  id,
  label,
  terms: [label],
  entities: ['Gaza'],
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

const map: TopicMap = {
  articles: 300,
  regions: [
    region(0, 0, 0, 200, 'gaza, israël'),
    region(1, 1, 1, 100, 'grève, syndicats'),
    region(2, 0.5, 0.5, 4, 'météo'),
  ],
  edges: [{ from: 0, to: 1, shared: ['Gaza', 'Israël'], weight: 2 }],
};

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
              { year: 2025, articles: 50, engagement: 10 },
              { year: 2026, articles: 52, engagement: 10 },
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
