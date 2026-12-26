import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asRead } from './topic-map-as-read';
import { topicMapViewModel } from './topic-map-view-model';
import type { TopicMap } from './topic-map';

const whole = (): { years: [number, number]; map: TopicMap } => {
  const file = JSON.parse(
    readFileSync(join(__dirname, '../server/assets/revue-de-l-annee/topic-map.json'), 'utf8'),
  );
  const entry = file.lists.find((list: { list: string }) => list.list === 'fr');
  return { years: file.years, map: entry.map };
};

describe('the map as the page reads it', () => {
  it('draws exactly the same map from the pared one', () => {
    const { years, map } = whole();

    for (const only of [undefined, years[0], years[1]]) {
      expect(topicMapViewModel(asRead(map), years, { only })).toEqual(
        topicMapViewModel(map, years, { only }),
      );
    }
  });

  it('leaves out what no page reads', () => {
    const { map } = whole();
    const pared = asRead(map);
    const region = pared.regions[0]!;

    expect(region).not.toHaveProperty('terms');
    expect(region).not.toHaveProperty('entities');
    expect(region).not.toHaveProperty('headline');
    expect(region).not.toHaveProperty('from');
    expect(region).not.toHaveProperty('to');
    expect(region.years?.[0]).not.toHaveProperty('engagement');
    expect(region.years?.[0]).not.toHaveProperty('headline');
  });

  it('keeps what the drawing and the table are made of', () => {
    const { map } = whole();
    const pared = asRead(map);
    const region = pared.regions[0]!;

    expect(region.label.length).toBeGreaterThan(0);
    expect(region.articles).toBeGreaterThan(0);
    expect(typeof region.x).toBe('number');
    expect(region.outlets?.[0]?.handle.length).toBeGreaterThan(0);
    expect(region.years?.[0]?.articles).toBeGreaterThan(0);
    expect(pared.outlets?.[0]?.avatar).toMatch(/^https:/);
    expect(pared.edges.length).toBe(map.edges.length);
    expect(pared.families?.length).toBe(map.families?.length);
  });

  it('weighs less than half of what it was asked to carry', () => {
    const { map } = whole();

    expect(JSON.stringify(asRead(map)).length).toBeLessThan(
      JSON.stringify(map).length / 2,
    );
  });
});
