import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asRead } from './topic-map-as-read';
import { topicMapViewModel } from './topic-map-view-model';
import type { TopicMap } from './topic-map';
import { apiIdOf } from './publisher-lists';

const whole = (): { years: [number, number]; map: TopicMap } => {
  const file = JSON.parse(
    readFileSync(join(__dirname, '../server/assets/revue-de-l-annee/topic-map.json'), 'utf8'),
  );
  // A map written since the lists were renamed names them as the site does;
  // one written before names them as the API did, and is read through the
  // translation. Either spelling is this list.
  const entry = file.lists.find((list: { list: string }) =>
    ['presse-francaise', apiIdOf('presse-francaise')].includes(list.list),
  );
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

    // The three words a publication is matched against are read; the rest of
    // the clustering vocabulary is not.
    expect(region.terms?.length ?? 0).toBeLessThanOrEqual(3);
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

describe('the words a subject goes by', () => {
  it('keeps three of them, to match a publication against', () => {
    const map = {
      articles: 1,
      regions: [
        {
          id: 0,
          label: 'Paris',
          terms: ['france', 'français', 'française', 'paris', 'bsky'],
          entities: ['France'],
          articles: 1,
          x: 0.1,
          y: 0.2,
        },
      ],
      edges: [],
    } as never;

    expect(asRead(map).regions[0]?.terms).toEqual(['france', 'français', 'française']);
  });

  it('says nothing when the generator named none', () => {
    const map = {
      articles: 1,
      regions: [{ id: 0, label: 'Paris', articles: 1, x: 0.1, y: 0.2 }],
      edges: [],
    } as never;

    expect(asRead(map).regions[0]?.terms).toBeUndefined();
  });
});
