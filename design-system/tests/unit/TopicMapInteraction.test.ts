// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import TopicMapPlot from '../../src/components/TopicMapPlot.vue';
import TopicMapTable from '../../src/components/TopicMapTable.vue';

const props = {
  figureId: 'carte-des-sujets',
  caption: 'Carte des sujets — 2025 / 2026',
  years: [2025, 2026],
  articles: 6543,
  regions: 60,
  dots: [
    { id: 0, label: 'gaza, israël', cx: 10, cy: 10, r: 7, articles: 248 },
    { id: 1, label: 'grève, syndicats', cx: 80, cy: 70, r: 4, articles: 100 },
  ],
  links: [{ from: 0, to: 1, x1: 10, y1: 10, x2: 80, y2: 70, shared: ['Gaza'] }],
  marks: [
    {
      handle: 'mediapart.fr',
      cx: 20,
      cy: 20,
      r: 3,
      articles: 120,
      avatar: 'https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:abc/x@jpeg',
    },
    { handle: 'afp.com', cx: 60, cy: 50, r: 2, articles: 80 },
  ],
  ties: [
    { handle: 'mediapart.fr', to: 0, x1: 20, y1: 20, x2: 10, y2: 10 },
    { handle: 'afp.com', to: 1, x1: 60, y1: 50, x2: 80, y2: 70 },
  ],
  rows: [
    {
      id: 0,
      label: 'gaza, israël',
      entities: ['Gaza', 'Israël'],
      articles: 248,
      direction: 'down' as const,
      outlets: ['mediapart.fr', 'afp.com'],
      years: [
        { year: 2025, articles: 147, engagement: 2000, publications: [
        { quote: 'Gaza, deuxième jour', handle: 'afp.com', day: '2025-03-03', href: '/2025-03-03/a' },
        { quote: 'Une trêve fragile', handle: 'mediapart.fr', day: '2025-03-05', href: '/2025-03-05/b' },
      ] },
        {
          year: 2026,
          articles: 101,
          engagement: 1500,
          publications: [
            { quote: 'Les hôpitaux à bout', handle: 'humanite.fr', day: '2026-01-09', href: '/2026-01-09/c' },
          ],
        },
      ],
    },
    {
      id: 1,
      label: 'grève, syndicats',
      entities: ['CGT'],
      articles: 100,
      direction: 'up' as const,
      outlets: ['humanite.fr'],
      years: [
        { year: 2025, articles: 40, engagement: 500 },
        { year: 2026, articles: 60, engagement: 900 },
      ],
    },
  ],
};

const sheet = readFileSync(join(process.cwd(), 'src/styles/components.css'), 'utf-8');
const block = sheet.slice(sheet.indexOf('/* Topic map */'), sheet.indexOf('/* Checkbox */'));

describe('TopicMap — naming a region on the drawing', () => {
  it('names no region until one is pointed at', () => {
    const page = mount(TopicMapPlot, { props });
    expect(page.find('[data-test="dot-label"]').exists()).toBe(false);
  });

  it('names the region the pointer rests on', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[1].trigger('mouseenter');
    const label = page.find('[data-test="dot-label"]');
    expect(label.exists()).toBe(true);
    expect(label.text()).toContain('grève, syndicats');
  });

  it('says how much that region carried, so the dot’s size has a number', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0].trigger('mouseenter');
    expect(page.find('[data-test="dot-label"]').text()).toMatch(/248/);
  });

  it('forgets the region once the pointer leaves', async () => {
    const page = mount(TopicMapPlot, { props });
    const dot = page.findAll('[data-test="dot"]')[0];
    await dot.trigger('mouseenter');
    await dot.trigger('mouseleave');
    expect(page.find('[data-test="dot-label"]').exists()).toBe(false);
  });

  it('gives every mark a native tooltip, for a pointer that never hovers long', () => {
    const page = mount(TopicMapPlot, { props });
    expect(page.findAll('[data-test="dot"] title').map((node) => node.text())).toEqual([
      expect.stringContaining('gaza, israël'),
      expect.stringContaining('grève, syndicats'),
    ]);
    expect(page.findAll('[data-test="outlet"] title').map((node) => node.text())).toEqual([
      expect.stringContaining('mediapart.fr'),
      expect.stringContaining('afp.com'),
    ]);
  });
});

describe('TopicMap — the drawing arrives rather than appearing', () => {
  it('stands the dots up one after another', () => {
    expect(block).toMatch(/@keyframes rdp-topic-map-dot/);
    expect(block).toMatch(/\.rdp-topic-map__dot \{[^}]*animation:/);
  });

  it('holds still for a reader who asked for less movement', () => {
    expect(block).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?rdp-topic-map__dot[\s\S]*?animation: none/);
  });
});

describe('TopicMap — the table reads straight down its columns', () => {
  it('sets each figure’s heading over the figures, not over the gap beside them', () => {
    // The counts are end-aligned; a start-aligned heading above them floats
    // off over the previous column.
    expect(block).toMatch(/thead th \+ th \{[^}]*text-align: end/);
  });
});

describe('TopicMap — opening what a count is made of', () => {
  it('offers each count as something to open, the way the weeks offer their articles', () => {
    const page = mount(TopicMapTable, { props });
    const opener = page.findAll('[data-test="open-publications"]');
    expect(opener.length).toBeGreaterThan(0);
    expect(opener[0].attributes('aria-expanded')).toBe('false');
  });

  it('lists no publication until a count is opened', () => {
    const page = mount(TopicMapTable, { props });
    expect(page.find('[data-test="publications"]').exists()).toBe(false);
  });

  it('lists that year’s publications when its count is opened', async () => {
    const page = mount(TopicMapTable, { props });
    await page.findAll('[data-test="open-publications"]')[0].trigger('click');
    const list = page.find('[data-test="publications"]');
    expect(list.exists()).toBe(true);
    expect(list.text()).toContain('Gaza, deuxième jour');
    expect(list.text()).toContain('afp.com');
    expect(list.text()).toContain('Une trêve fragile');
  });

  it('links each publication to the day it ran, as the weeks do', async () => {
    const page = mount(TopicMapTable, { props });
    await page.findAll('[data-test="open-publications"]')[0].trigger('click');
    expect(page.find('[data-test="publications"] a').attributes('href')).toBe('/2025-03-03/a');
  });

  it('opens the whole region when the total is the count that was clicked', async () => {
    const page = mount(TopicMapTable, { props });
    const openers = page.findAll('[data-test="open-publications"]');
    await openers[2].trigger('click');
    const list = page.find('[data-test="publications"]');
    expect(list.text()).toContain('Gaza, deuxième jour');
    expect(list.text()).toContain('Les hôpitaux à bout');
  });

  it('closes the list when its count is clicked again', async () => {
    const page = mount(TopicMapTable, { props });
    const opener = page.findAll('[data-test="open-publications"]')[0];
    await opener.trigger('click');
    await opener.trigger('click');
    expect(page.find('[data-test="publications"]').exists()).toBe(false);
  });

  it('leaves a count with nothing behind it as plain text', () => {
    const bare = {
      ...props,
      rows: [{ ...props.rows[1], years: [{ year: 2025, articles: 40, engagement: 500 }] }],
    };
    const page = mount(TopicMapTable, { props: bare });
    expect(page.findAll('[data-test="open-publications"]')).toHaveLength(0);
    expect(page.text()).toContain('40');
  });
});

describe('TopicMapTable — a publication reads on the review’s own ground', () => {
  it('takes its link colour from the review, not from the light-theme link', () => {
    expect(block).toMatch(/\.rdp-topic-map__source \{[^}]*color: inherit/);
  });

  it('gives the subject the room it needs, and the counts what is left', () => {
    expect(block).toMatch(/\.rdp-topic-map__table (thead th|th):first-child \{[^}]*(inline-size|width)/);
  });

  it('keeps the arrow off the word it repeats', () => {
    expect(block).toMatch(/\.rdp-topic-map__move \{[^}]*gap/);
  });
});

describe('TopicMapPlot — the press on the map', () => {
  it('draws each outlet as a mark of its own, told apart from a subject', () => {
    const page = mount(TopicMapPlot, { props });
    expect(page.findAll('[data-test="outlet"]')).toHaveLength(2);
  });

  it('ties each outlet to the subjects it carried', () => {
    const page = mount(TopicMapPlot, { props });
    expect(page.findAll('[data-test="tie"]')).toHaveLength(2);
  });

  it('names the outlet the pointer rests on, and says how much it carried', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="outlet"]')[0].trigger('mouseenter');
    const label = page.find('[data-test="dot-label"]');
    expect(label.text()).toContain('mediapart.fr');
    expect(label.text()).toMatch(/120/);
  });

  it('shows only that outlet’s ties while it is pointed at', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="outlet"]')[0].trigger('mouseenter');
    const lit = page.findAll('[data-test="tie"]').filter((tie) =>
      (tie.attributes('class') ?? '').includes('--lit'),
    );
    expect(lit).toHaveLength(1);
  });

  it('lights the outlets of a subject when that subject is pointed at', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0].trigger('mouseenter');
    const lit = page.findAll('[data-test="tie"]').filter((tie) =>
      (tie.attributes('class') ?? '').includes('--lit'),
    );
    expect(lit).toHaveLength(1);
  });
});

describe('TopicMapTable — who carried each subject', () => {
  it('names the press beside the subject it carried', () => {
    const page = mount(TopicMapTable, { props });
    expect(page.find('[data-test="row-outlets"]').text()).toContain('mediapart.fr');
  });
});

describe('TopicMapPlot — an outlet can be pointed at', () => {
  it('gives the outlet square a hit area, which an unfilled shape has not', () => {
    // Measured in a browser: with fill: none only the stroke takes the
    // pointer, so the subject behind the square swallowed every hover.
    expect(block).toMatch(/\.rdp-topic-map__outlet \{[^}]*pointer-events: all/);
  });
});

describe('TopicMapPlot — the press shows its face', () => {
  it('draws the outlet’s avatar where the collector stored one', () => {
    const page = mount(TopicMapPlot, { props });
    const face = page.find('[data-test="outlet"] image');
    expect(face.attributes('href')).toBe(
      'https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:abc/x@jpeg',
    );
  });

  it('rounds the avatar, so a face reads as a mark and not as a tile', () => {
    expect(block).toMatch(/\.rdp-topic-map__face \{[^}]*clip-path: circle/);
  });

  it('falls back to a plain mark for an outlet with no avatar', () => {
    const page = mount(TopicMapPlot, { props });
    const marks = page.findAll('[data-test="outlet"]');
    expect(marks[0].find('image').exists()).toBe(true);
    expect(marks[1].find('image').exists()).toBe(false);
    expect(marks[1].find('circle').exists()).toBe(true);
  });

  it('rings every outlet, avatar or not, so the press is told from the subjects', () => {
    const page = mount(TopicMapPlot, { props });
    expect(page.findAll('[data-test="outlet"] .rdp-topic-map__ring')).toHaveLength(2);
  });
});

describe('TopicMapPlot — a face the CDN no longer serves', () => {
  it('falls back to a plain mark when the avatar fails to load', async () => {
    const page = mount(TopicMapPlot, { props });
    expect(page.findAll('[data-test="outlet"]')[0].find('image').exists()).toBe(true);
    await page.findAll('[data-test="outlet"]')[0].find('image').trigger('error');
    expect(page.findAll('[data-test="outlet"]')[0].find('image').exists()).toBe(false);
    expect(page.findAll('[data-test="outlet"]')[0].find('circle').exists()).toBe(true);
  });
});
