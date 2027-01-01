// @vitest-environment happy-dom
import { styleSheet } from './_styles';
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import TopicMapReading from '../../src/components/TopicMapReading.vue';
import { finishesFor, FINISHES_BY_DEFAULT, FINISHES } from '../../src/utils/topic-map-finishes';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import TopicMapPlot from '../../src/components/TopicMapPlot.vue';
import TopicMapTable from '../../src/components/TopicMapTable.vue';

// The strip that says a list is on its way waits 300ms before it shows, so a
// wait too short to read never flashes: these cases are about what it says
// once it is there.
const waitedOut = async (page: { vm: { $nextTick: () => Promise<void> } }): Promise<void> => {
  await new Promise((done) => setTimeout(done, 340));
  await page.vm.$nextTick();
};

const props = {
  figureId: 'carte-des-sujets',
  caption: 'Carte des sujets — 2025 / 2026',
  years: [2025, 2026],
  articles: 6543,
  regions: 60,
  dots: [
    {
      id: 0,
      label: 'gaza, israël',
      cx: 10,
      cy: 10,
      r: 7,
      articles: 248,
      outlets: ['mediapart.fr'],
    },
    { id: 1, label: 'grève, syndicats', cx: 80, cy: 70, r: 4, articles: 100 },
  ],
  links: [{ from: 0, to: 1, x1: 10, y1: 10, x2: 80, y2: 70, shared: ['Gaza'] }],
  marks: [
    {
      handle: 'mediapart.fr',
      subjects: ['gaza, israël'],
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
      outlets: [
        { handle: 'mediapart.fr', articles: 2, avatar: 'https://cdn.example/m.jpg' },
        { handle: 'afp.com', articles: 1 },
      ],
      years: [
        { year: 2025, articles: 147, engagement: 2000 },
        { year: 2026, articles: 101, engagement: 1500 },
      ],
    },
    {
      id: 1,
      label: 'grève, syndicats',
      entities: ['CGT'],
      articles: 100,
      direction: 'up' as const,
      outlets: [{ handle: 'humanite.fr', articles: 2 }],
      years: [
        { year: 2025, articles: 40, engagement: 500 },
        { year: 2026, articles: 60, engagement: 900 },
      ],
    },
  ],
};

const sheet = styleSheet();
const block = sheet.slice(sheet.indexOf('/* Topic map */'), sheet.indexOf('/* OutletStandings */'));

describe('TopicMap — subjects named on the drawing itself', () => {
  it('writes each subject’s name beside its node, with nothing hovered', () => {
    const page = mount(TopicMapPlot, { props });
    const names = page.findAll('[data-test="label"]').map((label) => label.text());
    expect(names).toContain('gaza, israël');
    expect(names).toContain('grève, syndicats');
  });

  it('writes every name the ring of a family no longer crowds out', () => {
    const crowded = {
      ...props,
      families: [
        { id: 0, label: 'guerre', articles: 348 },
        { id: 1, label: 'social', articles: 100 },
      ],
      dots: [
        { ...props.dots[0], cx: 50, cy: 60, r: 6, family: 0 },
        { ...props.dots[1], cx: 50, cy: 42, r: 3, family: 1 },
      ],
      links: [],
      marks: [],
      ties: [],
    };
    const page = mount(TopicMapPlot, { props: crowded });
    const written = page.findAll('[data-test="label"]').map((label) => label.text());
    expect(written).toContain('gaza, israël');
    expect(written).toContain('grève, syndicats');
  });

  it('keeps a name from catching the pointer meant for its node', () => {
    expect(block).toMatch(/\.rdp-topic-map__label\s*\{[^}]*pointer-events:\s*none/);
  });

  it('writes the name under the node, clear of it', () => {
    const page = mount(TopicMapPlot, { props });
    const dot = page.findAll('[data-test="dot"]')[0]!;
    const label = page.findAll('[data-test="label"]')[0]!;
    const below = Number(dot.attributes('cy')) + Number(dot.attributes('r'));
    expect(Number(label.attributes('y'))).toBeGreaterThan(below);
  });

  // A node sits where the simulation leaves it, and the ones near an edge
  // had their names written past it: the name is placed under the node
  // without ever being measured against the drawing's own bounds, so it
  // was read over the page below the figure, or cut off by it.
  describe('a name near the edge of the drawing', () => {
    // The field is as tall as its box and as wide as the box is wider; with
    // no box to measure, as here, it is the hundred-unit square.
    const SIDE = 100;
    const GLYPH = 1.35;

    const atEdges = {
      ...props,
      links: [],
      marks: [],
      ties: [],
      dots: [
        { ...props.dots[0], id: 0, label: 'gaza', cx: 50, cy: 96, r: 6 },
        { ...props.dots[1], id: 1, label: 'palestine', cx: 50, cy: 6, r: 5 },
        { ...props.dots[0], id: 2, label: 'international', cx: 3, cy: 50, r: 2 },
        { ...props.dots[1], id: 3, label: 'proche-orient', cx: 97, cy: 50, r: 2 },
      ],
    };

    it('stays inside the drawing, top and bottom', () => {
      const page = mount(TopicMapPlot, { props: atEdges });
      const labels = page.findAll('[data-test="label"]');

      expect(labels.length, 'names written at all').toBeGreaterThan(0);
      for (const label of labels) {
        const y = Number(label.attributes('y'));

        expect(y, `${label.text()} above the top`).toBeGreaterThanOrEqual(0);
        expect(y, `${label.text()} below the bottom`).toBeLessThanOrEqual(SIDE);
      }
    });

    it('stays inside the drawing, left and right', () => {
      const page = mount(TopicMapPlot, { props: atEdges });
      const labels = page.findAll('[data-test="label"]');

      for (const label of labels) {
        const x = Number(label.attributes('x'));
        const half = (label.text().length * GLYPH) / 2;

        expect(x - half, `${label.text()} past the left`).toBeGreaterThanOrEqual(0);
        expect(x + half, `${label.text()} past the right`).toBeLessThanOrEqual(SIDE);
      }
    });
  });

  it('draws the name over the ties, so it is read and not crossed out', () => {
    const page = mount(TopicMapPlot, { props });
    const html = page.html();
    expect(html.indexOf('data-test="tie"')).toBeLessThan(html.indexOf('data-test="label"'));
  });
});

describe('TopicMap — naming a region on the drawing', () => {
  it('names nothing until something is pointed at', () => {
    const page = mount(TopicMapPlot, { props });
    const reading = page.find('[data-test="reading"]');
    expect(reading.text()).not.toContain('grève, syndicats');
    expect(reading.text()).not.toContain('gaza, israël');
  });

  it('names the region the pointer rests on', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[1]!.trigger('mouseenter');
    expect(page.find('[data-test="reading"]').text()).toContain('grève, syndicats');
  });

  it('reads the publications of the region it names', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, publications: carried } });
    await page.findAll('[data-test="dot"]')[0]!.trigger('mouseenter');
    const panel = page.find('[data-test="reading"]');
    expect(panel.text()).toContain('gaza, israël');
    expect(panel.findAll('[data-testid="post-card"]').length).toBeGreaterThan(0);
  });
  it('reads one thing at a time: the last pointed at replaces the one before', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('mouseenter');
    await page.findAll('[data-test="dot"]')[1]!.trigger('mouseenter');
    const reading = page.find('[data-test="reading"]');
    expect(reading.text()).toContain('grève, syndicats');
    expect(reading.text()).not.toContain('gaza, israël');
  });

  it('writes the name in a place of the page’s own, not in the browser’s tooltip', async () => {
    const page = mount(TopicMapPlot, { props });
    // The native tooltip is the browser's: it arrives after a second, in a
    // font and a colour the page has no say over, and never on a touch.
    expect(page.findAll('title')).toHaveLength(0);
    await page.findAll('[data-test="dot"]')[0]!.trigger('mouseenter');
    expect(page.find('[data-test="reading"]').classes()).toContain('rdp-topic-map__reading');
  });

  it('reads every node in the same place, wherever the node is', async () => {
    const page = mount(TopicMapPlot, { props });
    const where = async (at: number): Promise<string | undefined> => {
      await page.findAll('[data-test="dot"]')[at]!.trigger('mouseenter');
      return page.find('[data-test="reading"]').attributes('style');
    };
    expect(await where(0)).toBe(await where(1));
  });
});


describe('TopicMap — the drawing arrives rather than appearing', () => {
  it('stands the dots up one after another', () => {
    expect(block).toMatch(/@keyframes rdp-topic-map-dot/);
    expect(block).toMatch(/\.rdp-topic-map__dot \{[^}]*animation:/);
  });

  it('holds still for a reader who asked for less movement', () => {
    // Asked for where motion is welcome, rather than given to everyone and
    // taken back: the plain state of a dot is a dot that is simply there.
    expect(block).toMatch(
      /\.rdp-topic-map__dot \{[\s\S]*?@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?animation: rdp-topic-map-dot/,
    );
    expect(block).not.toMatch(/rdp-topic-map__dot[\s\S]*?animation:\s*none/);
  });
});

describe('TopicMap — one word names a subject', () => {
  it('states the subject and nothing beside it', () => {
    const page = mount(TopicMapTable, { props });
    const subject = page.find('.rdp-topic-map__subject');
    // The word, and who carried it; no second list of terms beside them.
    expect(subject.text()).toContain('gaza, israël');
    expect(page.find('.rdp-topic-map__entities').exists()).toBe(false);
  });
});

describe('TopicMap — the table reads straight down its columns', () => {
  it('sets each figure’s heading over the figures, not over the gap beside them', () => {
    // The counts are end-aligned; a start-aligned heading above them floats
    // off over the previous column.
    expect(block).toMatch(/thead th \+ th \{[^}]*text-align: end/);
  });
});

const post = (handle: string, body: string, at: string) => ({
  id: `${handle}-${at}`,
  authorName: handle,
  authorHandle: handle,
  body,
  publishedAt: new Date(at),
  metrics: { replies: 0, reposts: 2, likes: 10 },
  publicationUrl: `https://bsky.app/profile/${handle}/post/x`,
});

const carried = {
  key: 'sujet-0',
  posts: [
    post('afp.com', 'Gaza, deuxième jour', '2025-03-03T09:00:00'),
    post('mediapart.fr', 'Une trêve fragile à Gaza', '2025-03-05T09:00:00'),
    post('humanite.fr', 'Les hôpitaux de Gaza à bout', '2026-01-09T09:00:00'),
  ],
};

describe('TopicMap — a family groups without naming what it groups', () => {
  it('rings the families it arranges by, and writes no name over them', () => {
    const page = mount(TopicMapPlot, {
      props: {
        ...props,
        families: [
          { id: 0, label: 'guerre', articles: 348 },
          { id: 1, label: 'social', articles: 100 },
        ],
        dots: [
          { ...props.dots[0], family: 0 },
          { ...props.dots[1], family: 1 },
        ],
      },
    });
    expect(page.findAll('[data-test="family"]').length).toBeGreaterThan(0);
    expect(page.findAll('[data-test="family"]')[0]!.text()).toBe('');
    expect(page.html()).not.toContain('rdp-topic-map__family-label');
  });
});

describe('TopicMap — a node says how much it holds while pointed at', () => {
  it('states the publications of the keyword the pointer rests on', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('mouseenter');
    const said = page.find('[data-test="reading"]').text();
    expect(said).toContain('gaza');
    expect(said).toMatch(/248 publications/);
  });

  it('matches the list under a keyword on the words that keyword shows', async () => {
    const page = mount(TopicMapPlot, {
      props: {
        ...props,
        // "mort" is a term the clustering kept behind "décès"; a reader
        // comparing the name with the list reads it as a stranger.
        dots: [{ ...props.dots[0], label: 'décès', keywords: ['décès', 'mort', 'secours'] }],
        publications: {
          key: 'sujet-0',
          posts: [
            post('liberation.fr', 'Il est mort samedi après sa prise en charge', '2026-10-22T10:32:00'),
            post('afp.com', 'Le décès a été confirmé hier', '2026-10-23T09:00:00'),
          ],
        },
      },
    });
    await page.findAll('[data-test="dot"]')[0]!.trigger('click');
    const said = page.find('[data-test="publications"]').text();
    expect(said).toContain('décès');
    expect(said).not.toContain('mort samedi');
  });
});

describe('TopicMap — a press opens what it published, not what it did not', () => {
  it('asks for the subjects an outlet carried when its face is pressed', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="outlet"]')[0]!.trigger('click');
    const asked = page.emitted('open')?.[0]?.[0] as { key: string; subjects: number[] };
    expect(asked.key).toBe('presse-mediapart.fr');
    expect(asked.subjects.length).toBeGreaterThan(0);
  });

  it('lists under a face only what that press published', async () => {
    const page = mount(TopicMapPlot, {
      props: { ...props, publications: { key: 'presse-mediapart.fr', posts: carried.posts } },
    });
    await page.findAll('[data-test="outlet"]')[0]!.trigger('click');
    const said = page.find('[data-test="publications"]').text();
    expect(said).toContain('mediapart.fr');
    expect(said).not.toContain('humanite.fr');
  });
});

describe('TopicMap — a list never holds what it was not asked for', () => {
  it('lists under a node only the publications that say its keyword', async () => {
    const page = mount(TopicMapPlot, {
      props: {
        ...props,
        dots: props.dots.map((dot) => ({ ...dot, keywords: [] })),
        publications: carried,
      },
    });
    await page.findAll('[data-test="dot"]')[0]!.trigger('click');
    const said = page.find('[data-test="reading"]').text().toLowerCase();
    expect(said).not.toContain('twin peaks');
    for (const card of page.findAll('[data-test="publications"] li')) {
      expect(card.text().toLowerCase()).toContain('gaza');
    }
  });
});

describe('TopicMap — a tally is the way into what that press carried', () => {
  it('says nothing before the faces: the figures speak for themselves', () => {
    const page = mount(TopicMapTable, { props: { ...props, only: 2026 } });
    expect(page.find('[data-test="row-outlets"]').text()).not.toContain('Porté par');
  });

  it('asks for a subject when the tally beside a face is pressed', async () => {
    const page = mount(TopicMapTable, { props: { ...props, only: 2026 } });
    await page.find('[data-test="open-carried"]').trigger('click');
    expect(page.emitted('open')?.[0]).toEqual([
      { key: 'sujet-0', subjects: [0], cell: 'mediapart.fr' },
    ]);
  });

  it('lists under the row only what that press carried of the subject', async () => {
    const page = mount(TopicMapTable, {
      props: { ...props, only: 2026, publications: carried },
    });
    await page.find('[data-test="open-carried"]').trigger('click');
    const said = page.find('[data-test="publications"]').text();
    expect(said).toContain('mediapart.fr');
    expect(said).not.toContain('humanite.fr');
  });
});

describe('TopicMap — reading a node is a decision, not a glance', () => {
  // A list of publications sits under the whole table: its cards then centre
  // on the table rather than on a part of it.
  it('spans every column with the publications it opens', async () => {
    const page = mount(TopicMapTable, { props: { ...props, only: 2026 } });
    await page.find('[data-test="open-publications"]').trigger('click');
    const columns = page.findAll('thead th').length;
    const cell = page.find('[data-test="publications-cell"]');
    expect(cell.exists()).toBe(true);
    expect(Number(cell.attributes('colspan'))).toBe(columns);
  });

  it('opens nothing while the pointer merely passes over a node', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('mouseenter');
    expect(page.emitted('open')).toBeUndefined();
  });

  it('opens the node a reader presses', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('click');
    expect(page.emitted('open')).toEqual([[{ key: 'sujet-0', subjects: [0] }]]);
  });

  it('keeps the publications it is showing while a node travels', async () => {
    // Through travel the list stays; only a list on its way replaces it.
    const page = mount(TopicMapPlot, { props: { ...props, publications: carried } });
    await page.findAll('[data-test="dot"]')[0]!.trigger('click');
    expect(page.findAll('[data-test="publications"] li').length).toBeGreaterThan(0);

    await page.findAll('[data-test="dot"]')[1]!.trigger('click');
    expect(page.findAll('[data-test="publications"] li').length).toBeGreaterThan(0);
    expect(page.find('[data-test="publications-pending"]').exists()).toBe(false);
  });

  it('offers the way back to the drawing once a list is open', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, publications: carried } });
    await page.findAll('[data-test="dot"]')[0]!.trigger('click');
    const back = page.find('[data-test="back"]');
    expect(back.exists()).toBe(true);
    expect(back.attributes('href')).toBe('#carte-des-sujets-plot');
  });

  it('puts the controls above the drawing, where they are read first', () => {
    const page = mount(TopicMapPlot, { props });
    const html = page.html();
    expect(html.indexOf('data-test="arrangement"')).toBeLessThan(html.indexOf('<svg'));
  });

  it('lets the page scroll rather than scrolling inside itself', () => {
    const panel = /\.rdp-topic-map__reading \{[^}]*\}/.exec(block)?.[0] ?? '';
    expect(panel).not.toMatch(/max-block-size/);
    expect(panel).not.toMatch(/overflow/);
  });
});

describe('TopicMap — the panel reads publications, not prose', () => {
  it('asks for the publications of the node a reader presses', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('click');
    expect(page.emitted('open')?.length).toBeGreaterThan(0);
  });

  it('keeps the name and what it holds, and drops the chips and the carriers', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('mouseenter');
    const panel = page.find('[data-test="reading"]');
    expect(panel.text()).toContain('gaza');
    expect(panel.find('.rdp-topic-map__reading-tally').text()).toMatch(/publications/);
    // Once a list is open it states its own count: two counts of one node,
    // each counting something else, is how 222 and 326 came to stand together.
    expect(page.find('[data-test="publications-tally"]').exists()).toBe(false);
    expect(page.findAll('[data-test="keyword"]')).toHaveLength(0);
    expect(panel.find('.rdp-topic-map__reading-about').exists()).toBe(false);
  });

  it('says nothing about the map in prose under it', () => {
    const page = mount(TopicMapPlot, { props });
    expect(page.find('[data-test="arrangement-note"]').exists()).toBe(false);
    expect(page.findAll('.rdp-topic-map__note')).toHaveLength(0);
    expect(page.find('.rdp-topic-map__elsewhere').exists()).toBe(false);
  });
});

describe('TopicMap — what is dimmed, and for how long', () => {
  it('dims nothing while the pointer rests nowhere', () => {
    const page = mount(TopicMapPlot, { props });
    expect(page.findAll('.rdp-topic-map__outlet--aside')).toHaveLength(0);
    expect(page.findAll('.rdp-topic-map__dot--aside')).toHaveLength(0);
  });

  it('sets the rest aside while the pointer rests on one node', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('mouseenter');
    expect(page.findAll('.rdp-topic-map__outlet--aside').length).toBeGreaterThan(0);
  });

  it('lifts them again when the pointer leaves, though the panel keeps its node', async () => {
    const page = mount(TopicMapPlot, { props });
    const dot = page.findAll('[data-test="dot"]')[0]!;
    await dot.trigger('mouseenter');
    await dot.trigger('mouseleave');
    expect(page.findAll('.rdp-topic-map__outlet--aside')).toHaveLength(0);
    expect(page.findAll('.rdp-topic-map__dot--aside')).toHaveLength(0);
    expect(page.find('[data-test="reading"]').text()).toContain('gaza, israël');
  });

  it('keeps every title at full strength when nothing is pointed at', () => {
    const page = mount(TopicMapPlot, { props });
    const sheet = block;
    expect(sheet).toMatch(/\.rdp-topic-map__outlet \{[^}]*opacity:\s*1;/);
  });
});

describe('TopicMap — asking the drawing for another arrangement', () => {
  it('offers the arrangements the data can be drawn in, proximity first', () => {
    const page = mount(TopicMapPlot, { props });
    const choices = page.findAll('[data-test="arrangement"] .rdp-choice-bar__long');
    expect(choices.map((choice) => choice.text())).toEqual([
      'Par proximité',
      'Par famille',
      'Par volume',
    ]);
    expect(page.find('svg').attributes('data-arrangement')).toBe('reading');
  });

  it('takes the arrangement a reader picks', async () => {
    const page = mount(TopicMapPlot, { props });
    const radios = page.findAll('[data-test="arrangement"] input[type="radio"]');
    await radios[2]!.setValue(true);
    expect(page.find('svg').attributes('data-arrangement')).toBe('volume');
  });

  it('drops the family rings when the places no longer say where a family is', async () => {
    const page = mount(TopicMapPlot, {
      props: {
        ...props,
        families: [{ id: 0, label: 'guerre', articles: 348 }],
        dots: props.dots.map((dot) => ({ ...dot, family: 0 })),
      },
    });
    const radios = page.findAll('[data-test="arrangement"] input[type="radio"]');
    expect(page.findAll('[data-test="family"]').length).toBeGreaterThan(0);
    await radios[2]!.setValue(true);
    expect(page.findAll('[data-test="family"]')).toHaveLength(0);
    await radios[1]!.setValue(true);
    expect(page.findAll('[data-test="family"]').length).toBeGreaterThan(0);
  });

  it('draws the places the arrangement asks for', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="arrangement"] input[type="radio"]')[1]!.setValue(true);
    expect(page.find('svg').attributes('data-arrangement')).toBe('families');
  });
  it('waits in a place of its own, named, before anything is pointed at', () => {
    const page = mount(TopicMapPlot, { props });
    const reading = page.find('[data-test="reading"]');
    expect(reading.exists()).toBe(true);
    expect(reading.text()).toContain('Survolez');
  });

  it('reads the subject there, named, rather than beside the pointer', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('mouseenter');
    expect(page.find('[data-test="reading"]').text()).toContain('gaza, israël');
  });

  it('keeps the last subject once the pointer leaves, so it can be reached', async () => {
    const page = mount(TopicMapPlot, { props });
    const dot = page.findAll('[data-test="dot"]')[0]!;
    await dot.trigger('mouseenter');
    await dot.trigger('mouseleave');
    expect(page.find('[data-test="reading"]').text()).toContain('gaza, israël');
  });

  it('asks its page for that subject’s articles when it is pressed', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('click');
    expect(page.emitted('open')).toEqual([[{ key: 'sujet-0', subjects: [0] }]]);
  });

  it('lists the publications that say the subject, in the same place', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, publications: carried } });
    await page.findAll('[data-test="dot"]')[0]!.trigger('mouseenter');
    const cards = page.findAll('[data-test="publications"] li');
    expect(cards).toHaveLength(3);
    expect(page.find('[data-test="reading"]').text()).toContain('Gaza, deuxième jour');
  });

  it('says it is fetching while they are on their way', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, pending: true } });
    await page.findAll('[data-test="dot"]')[0]!.trigger('mouseenter');
    expect(page.find('[data-test="publications-pending"]').exists()).toBe(true);
  });

  it('reads a title the same way, by its name', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="outlet"]')[0]!.trigger('mouseenter');
    expect(page.find('[data-test="reading"]').text()).toContain('mediapart.fr');
  });
});

describe('TopicMap — opening what a count is made of', () => {
  it('offers each count as something to open, the way the weeks offer their articles', () => {
    const page = mount(TopicMapTable, { props });
    const opener = page.findAll('[data-test="open-publications"]')!;
    expect(opener.length).toBeGreaterThan(0);
    expect(opener[0]!.attributes('aria-expanded')).toBe('false');
  });

  it('asks its page for the subject’s articles when a count is opened', async () => {
    const page = mount(TopicMapTable, { props });
    await page.findAll('[data-test="open-publications"]')[0]!.trigger('click');
    expect(page.emitted('open')?.[0]).toEqual([{ key: 'sujet-0', subjects: [0], cell: '2025' }]);
  });

  it('lists no publication until a count is opened', () => {
    const page = mount(TopicMapTable, { props: { ...props, publications: carried } });
    expect(page.find('[data-test="publications"]').exists()).toBe(false);
  });

  it('says it is fetching while the articles are on their way', async () => {
    const page = mount(TopicMapTable, { props: { ...props, pending: true } });
    await page.findAll('[data-test="open-publications"]')[0]!.trigger('click');
    expect(page.find('[data-test="publications-pending"]').exists()).toBe(true);
  });

  it('lists every article of that year, not a sample of them', async () => {
    const page = mount(TopicMapTable, { props: { ...props, publications: carried } });
    await page.findAll('[data-test="open-publications"]')[0]!.trigger('click');
    const list = page.find('[data-test="publications"]');
    expect(list.findAll('[data-testid="post-card"]').length).toBeGreaterThan(0);
    expect(list.text()).toContain('Gaza, deuxième jour');
    expect(list.text()).toContain('Une trêve fragile');
    expect(list.text()).not.toContain('Les hôpitaux à bout');
  });

  it('reads each article on the card the daily review reads it on', async () => {
    const page = mount(TopicMapTable, { props: { ...props, publications: carried } });
    await page.findAll('[data-test="open-publications"]')[0]!.trigger('click');
    expect(page.find('[data-test="publications"] [data-testid="post-card"]').exists()).toBe(true);
  });

  it('opens the whole region when the total is the count that was clicked', async () => {
    const page = mount(TopicMapTable, { props: { ...props, publications: carried } });
    await page.findAll('[data-test="open-publications"]')[2]!.trigger('click');
    const list = page.find('[data-test="publications"]');
    expect(list.findAll('[data-testid="post-card"]')).toHaveLength(3);
  });

  it('states what each publication carried: its shares, then its likes', async () => {
    const page = mount(TopicMapTable, { props: { ...props, publications: carried } });
    await page.findAll('[data-test="open-publications"]')[2]!.trigger('click');
    const travel = page.findAll('.rdp-metrics-bar')[0]?.text() ?? '';
    const card = carried.posts[0]!;
    // A share carries a post to readers who do not follow its author, which
    // a like does not: it leads, and the list is ranked by it.
    expect(travel).toContain(String(card.metrics.reposts));
    expect(travel).toContain(String(card.metrics.likes));
    expect(travel.indexOf(String(card.metrics.reposts))).toBeLessThan(
      travel.indexOf(String(card.metrics.likes)),
    );
    // The replies nobody counted stay unstated.
    expect(travel).not.toMatch(/réponse/);
  });

  it('states how many it is showing, so a long list is read knowingly', async () => {
    const page = mount(TopicMapTable, { props: { ...props, publications: carried } });
    await page.findAll('[data-test="open-publications"]')[2]!.trigger('click');
    expect(page.find('[data-test="publications-tally"]').text()).toContain('3');
  });

  it('closes the list when its count is clicked again', async () => {
    const page = mount(TopicMapTable, { props: { ...props, publications: carried } });
    const opener = page.findAll('[data-test="open-publications"]')[0]!;
    await opener.trigger('click');
    await opener.trigger('click');
    expect(page.find('[data-test="publications"]').exists()).toBe(false);
  });

  it('holds the articles of the subject that was asked for, and no other', async () => {
    const page = mount(TopicMapTable, {
      props: { ...props, publications: { key: 'sujet-1', posts: carried.posts } },
    });
    await page.findAll('[data-test="open-publications"]')[0]!.trigger('click');
    expect(page.find('[data-test="publications"]').exists()).toBe(false);
  });

  it('leaves a count with nothing behind it as plain text', () => {
    const bare = {
      ...props,
      rows: [{ ...props.rows[1], articles: 0, years: [{ year: 2025, articles: 0, engagement: 0 }] }],
    };
    const page = mount(TopicMapTable, { props: bare });
    expect(page.findAll('[data-test="open-publications"]')).toHaveLength(0);
  });
});

const families = [
  {
    id: 0,
    label: 'guerre',
    articles: 348,
    direction: 'down' as const,
    delta: -46,
    share: 1,
    years: [
      { year: 2025, articles: 187 },
      { year: 2026, articles: 161 },
    ],
    rows: props.rows,
  },
];

describe('TopicMap — reading a family rather than its subjects', () => {
  it('offers a family’s counts as something to open, as it offers a subject’s', () => {
    const page = mount(TopicMapTable, { props: { ...props, groups: families } });
    const opener = page.find('[data-test="family-row"] [data-test="open-publications"]')!;
    expect(opener.exists()).toBe(true);
    expect(opener.attributes('aria-expanded')).toBe('false');
  });

  it('asks its page for every subject the family gathers', async () => {
    const page = mount(TopicMapTable, { props: { ...props, groups: families } });
    await page.find('[data-test="family-row"] [data-test="open-publications"]').trigger('click');
    expect(page.emitted('open')?.[0]).toEqual([
      { key: 'famille-0', subjects: [0, 1], cell: '2025' },
    ]);
  });

  it('lists what the page sent back for the family, that says its name', async () => {
    const page = mount(TopicMapTable, {
      props: {
        ...props,
        groups: [{ ...families[0], label: 'Gaza' }, ...families.slice(1)],
        publications: { key: 'famille-0', posts: carried.posts },
      },
    });
    await page.find('[data-test="family-row"] [data-test="open-publications"]').trigger('click');
    const list = page.find('[data-test="publications"]');
    expect(list.exists()).toBe(true);
    expect(list.findAll('[data-testid="post-card"]')).toHaveLength(2);
  });

  it('opens folded, so the reader meets the families before the subjects', () => {
    const page = mount(TopicMapTable, { props: { ...props, groups: families } });
    const fold = page.find('[data-test="fold-family"]');
    expect(fold.exists()).toBe(true);
    expect(fold.attributes('aria-expanded')).toBe('false');
    expect(page.findAll('[data-test="subject-row"]')).toHaveLength(0);
  });

  it('opens a family on being asked, and folds it away again', async () => {
    const page = mount(TopicMapTable, { props: { ...props, groups: families } });
    await page.find('[data-test="fold-family"]').trigger('click');
    expect(page.findAll('[data-test="subject-row"]')).toHaveLength(2);
    expect(page.find('[data-test="fold-family"]').attributes('aria-expanded')).toBe('true');
    await page.find('[data-test="fold-family"]').trigger('click');
    expect(page.findAll('[data-test="subject-row"]')).toHaveLength(0);
  });

  it('keeps the family’s own figures on screen while it is folded', () => {
    const page = mount(TopicMapTable, { props: { ...props, groups: families } });
    expect(page.find('[data-test="family-row"]').text()).toContain('guerre');
    expect(page.find('[data-test="family-row"]').text()).toContain('348');
  });

  it('keeps every subject under the family it belongs to, once opened', async () => {
    const two = [
      { ...families[0], rows: [props.rows[0]] },
      { ...families[0], id: 1, label: 'social', rows: [props.rows[1]] },
    ];
    const page = mount(TopicMapTable, { props: { ...props, groups: two } });
    for (const fold of page.findAll('[data-test="fold-family"]')) await fold.trigger('click');
    // The table alone: the search field above it suggests the map's own
    // words, so reading positions off the whole document finds those first.
    const html = page.find('.rdp-topic-map__redrawing').html();
    expect(html.indexOf('guerre')).toBeLessThan(html.indexOf('gaza'));
    expect(html.indexOf('gaza')).toBeLessThan(html.indexOf('social'));
    expect(html.indexOf('social')).toBeLessThan(html.indexOf('grève'));
  });

  it('reads as one flat list when there are no families to fold', () => {
    const page = mount(TopicMapTable, { props });
    expect(page.find('[data-test="fold-family"]').exists()).toBe(false);
    expect(page.findAll('[data-test="subject-row"]').length).toBeGreaterThan(0);
  });
});

describe('TopicMapTable — a move is read as text, not only as a bar', () => {
  it('writes the figure in a colour that carries text on the review’s ground', () => {
    expect(block).toMatch(/\.rdp-topic-map__move--up \.rdp-topic-map__delta \{[^}]*--press-left-text/);
    expect(block).toMatch(/\.rdp-topic-map__move--down \.rdp-topic-map__delta \{[^}]*--press-right-text/);
  });

  it('draws the bar in the press colour it belongs to', () => {
    expect(block).toMatch(/\.rdp-topic-map__move--up \.rdp-topic-map__bar \{[^}]*--press-left[,)]/);
    expect(block).toMatch(/\.rdp-topic-map__move--down \.rdp-topic-map__bar \{[^}]*--press-right[,)]/);
  });
});

describe('TopicMapTable — a publication reads on the review’s own ground', () => {
  it('reads a card on the review’s dark ground, not on the site’s light one', () => {
    expect(block).toMatch(/\.rdp-topic-map__publications-row td \{[^}]*text-align: start/);
  });

  it('gives the subject the room it needs, and the counts what is left', () => {
    expect(block).toMatch(/\.rdp-topic-map__table (thead th|th):first-child \{[^}]*(inline-size|width)/);
  });

  it('lines the figure up with the bar beside it', () => {
    expect(block).toMatch(/\.rdp-topic-map__move-box \{[^}]*gap/);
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

  it('names the outlet the pointer rests on', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="outlet"]')[0]!.trigger('mouseenter');
    expect(page.find('[data-test="reading"]').text()).toContain('mediapart.fr');
  });

  it('shows only that outlet’s ties while it is pointed at', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="outlet"]')[0]!.trigger('mouseenter');
    const lit = page.findAll('[data-test="tie"]').filter((tie) =>
      (tie.attributes('class') ?? '').includes('--lit'),
    );
    expect(lit).toHaveLength(1);
  });

  it('lights the outlets of a subject when that subject is pointed at', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('mouseenter');
    const lit = page.findAll('[data-test="tie"]').filter((tie) =>
      (tie.attributes('class') ?? '').includes('--lit'),
    );
    expect(lit).toHaveLength(1);
  });
});

describe('TopicMapTable — who carried each subject', () => {
  it('names the press beside the subject it carried, in its face', () => {
    const page = mount(TopicMapTable, { props });
    const face = page.find('[data-test="carrier"] img');
    expect(face.attributes('src')).toBe('https://cdn.example/m.jpg');
    expect(face.attributes('alt')).toBe('mediapart.fr');
    expect(page.find('[data-test="carrier"] a').attributes('href')).toBe(
      'https://bsky.app/profile/mediapart.fr',
    );
  });
});

describe('TopicMapPlot — each end of a tie lights the other', () => {
  it('lights the ties of the subject the pointer rests on', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('mouseenter');
    expect(page.findAll('.rdp-topic-map__tie--lit').length).toBeGreaterThan(0);
  });

  it('lights the ties of the outlet the pointer rests on', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="outlet"]')[0]!.trigger('mouseenter');
    expect(page.findAll('.rdp-topic-map__tie--lit').length).toBeGreaterThan(0);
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
    expect(marks[0]!.find('image').exists()).toBe(true);
    expect(marks[1]!.find('image').exists()).toBe(false);
    expect(marks[1]!.find('circle').exists()).toBe(true);
  });

  it('rings every outlet, avatar or not, so the press is told from the subjects', () => {
    const page = mount(TopicMapPlot, { props });
    expect(page.findAll('[data-test="outlet"] .rdp-topic-map__ring')).toHaveLength(2);
  });
});

describe('TopicMapPlot — a face the CDN no longer serves', () => {
  it('falls back to a plain mark when the avatar fails to load', async () => {
    const page = mount(TopicMapPlot, { props });
    expect(page.findAll('[data-test="outlet"]')[0]!.find('image').exists()).toBe(true);
    await page.findAll('[data-test="outlet"]')[0]!.find('image').trigger('error');
    expect(page.findAll('[data-test="outlet"]')[0]!.find('image').exists()).toBe(false);
    expect(page.findAll('[data-test="outlet"]')[0]!.find('circle').exists()).toBe(true);
  });
});

describe('TopicMap — a node small enough to miss', () => {
  // One field unit is some 2.6 points on a phone, so the smallest keywords
  // are drawn four units across: a target of ten points without a floor.
  it('gives every node a target a thumb can land on', () => {
    const page = mount(TopicMapPlot, { props });
    const targets = page.findAll('[data-test="target"]');
    expect(targets).toHaveLength(props.dots.length);
    for (const target of targets) {
      expect(Number(target.attributes('r'))).toBeGreaterThanOrEqual(5);
    }
  });

  it('opens the keyword whose target was pressed', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="target"]')[1]!.trigger('click');
    expect(page.emitted('open')).toBeTruthy();
    expect(page.find('[data-test="reading"]').text()).toContain('grève, syndicats');
  });

  it('opens the keyword whose name was pressed', async () => {
    // The word is what a reader aims at, not the circle beside it.
    const page = mount(TopicMapPlot, { props });
    const named = page.findAll('[data-test="label"]');
    expect(named.length).toBeGreaterThan(0);
    await named[0]!.trigger('click');
    expect(page.emitted('open')).toBeTruthy();
  });

  it('keeps the target under the reader’s finger, not over the drawing', () => {
    // A target is a handle, never ink: it must not dim or hide a node.
    expect(block).toMatch(/\.rdp-topic-map__target \{[^}]*fill:\s*transparent/);
  });
});

describe('TopicMap — saying that a list is on its way', () => {
  const carried = { key: 'sujet-1', posts: [] };

  it('says it is fetching before anything is listed', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, pending: true } });
    await page.findAll('[data-test="target"]')[1]!.trigger('click');
    expect(page.find('[data-test="publications-pending"]').exists()).toBe(true);
  });

  it('says it is fetching while the keyword’s own list is on screen', async () => {
    // Asked again for the same keyword: its own publications stay, with a
    // strip above them for the wait.
    const listed = {
      key: 'sujet-0',
      posts: [
        {
          id: 'one',
          authorName: 'Mediapart',
          authorHandle: 'mediapart.fr',
          body: 'gaza',
          publishedAt: new Date('2026-02-02T10:00:00Z'),
          metrics: { replies: 0, reposts: 1, likes: 1 },
          hasMedia: false,
        },
      ],
    };
    const page = mount(TopicMapPlot, {
      props: { ...props, publications: listed, words: ['gaza'], pending: true },
    });
    // Node 0 is the one the listed publications belong to.
    await page.findAll('[data-test="target"]')[0]!.trigger('click');
    // A wait says nothing until it is long enough for a reader to notice.
    expect(page.find('[data-test="publications-loading"]').exists()).toBe(false);
    await waitedOut(page);
    expect(page.find('[data-test="publications-loading"]').exists()).toBe(true);
    expect(page.find('[data-test="publications"]').attributes('aria-busy')).toBe('true');
  });

  it('keeps the name with the list it names while the next one is fetched', async () => {
    // Neither half may move alone: the last keyword's list under the next
    // one's name is a false statement, and emptying the panel to avoid it
    // throws the page about on every press.
    const listed = {
      key: 'sujet-0',
      posts: [
        {
          id: 'one',
          authorName: 'Mediapart',
          authorHandle: 'mediapart.fr',
          body: 'gaza',
          publishedAt: new Date('2026-02-02T10:00:00Z'),
          metrics: { replies: 0, reposts: 1, likes: 1 },
          hasMedia: false,
        },
      ],
    };
    const page = mount(TopicMapPlot, { props: { ...props, publications: listed } });
    await page.findAll('[data-test="target"]')[0]!.trigger('click');
    expect(page.findAll('[data-testid="post-card"]').length).toBe(1);

    await page.setProps({ pending: true });
    await page.findAll('[data-test="target"]')[1]!.trigger('click');
    // Still the first keyword, still its one publication: true of what is
    // on screen, and nothing has been taken away.
    const naming = page.find('[data-test="reading"]').text();
    expect(naming).toContain('gaza, israël');
    expect(naming).not.toContain('grève');
    expect(page.findAll('[data-testid="post-card"]').length).toBe(1);
    await waitedOut(page);
    expect(page.find('[data-test="publications-loading"]').exists()).toBe(true);

    // Both change together when the answer is in.
    await page.setProps({ pending: false, publications: { key: 'sujet-1', posts: [] } });
    expect(page.find('[data-test="reading"]').text()).toContain('grève, syndicats');
  });

  it('stops saying so once the list has arrived', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, publications: carried } });
    await page.findAll('[data-test="target"]')[1]!.trigger('click');
    expect(page.find('[data-test="publications-pending"]').exists()).toBe(false);
    expect(page.find('[data-test="publications-loading"]').exists()).toBe(false);
  });
});

// The panel is one reading of one keyword: its name is what it lists.
describe('TopicMapPlot — the panel names what it is listing', () => {
  const postsOf = (word: string) => [
    {
      id: `${word}-1`,
      authorName: 'Libé',
      authorHandle: 'liberation.fr',
      body: `pour parler du ${word}, il faut`,
      publishedAt: new Date('2026-01-02T12:02:00'),
      metrics: { replies: 0, reposts: 61, likes: 90 },
    },
  ];

  it('keeps the pressed keyword’s name over its own list while another is pointed at', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, publications: undefined } });

    // Press the first keyword, and hand back its publications.
    await page.findAll('[data-test="target"]')[0]!.trigger('click');
    await page.setProps({ publications: { key: 'sujet-0', posts: postsOf('gaza') } });
    expect(page.find('.rdp-topic-map__reading-name').text()).toContain('gaza');

    // Now merely point at the second one.
    await page.findAll('[data-test="target"]')[1]!.trigger('mouseenter');

    const named = page.find('.rdp-topic-map__reading-name').text();
    const listed = page.find('[data-test="publications"]').text();
    expect(named, 'the panel took the name of a keyword it is not listing').toContain('gaza');
    expect(listed).toContain('gaza');
  });

  it('names a keyword that is only pointed at, when nothing is open', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, publications: undefined } });
    await page.findAll('[data-test="target"]')[1]!.trigger('mouseenter');
    expect(page.find('.rdp-topic-map__reading-name').text()).toContain('grève');
  });
});

// The table's list accounts for the count that was pressed.
describe('TopicMapTable — the list accounts for the number pressed', () => {
  it('states what it lists against the count the reader pressed', async () => {
    const page = mount(TopicMapTable, { props: { ...props, only: 2026 } });
    const counts = page.findAll('[data-test="open-publications"]');
    expect(counts.length).toBeGreaterThan(0);
    await counts[0]!.trigger('click');

    const asked = page.emitted('open')?.[0]?.[0] as { key: string };
    await page.setProps({
      publications: {
        key: asked.key,
        posts: [
          {
            id: 'a',
            authorName: 'Libé',
            authorHandle: 'liberation.fr',
            body: 'à Gaza, ce vendredi',
            publishedAt: new Date('2026-01-02T12:02:00'),
            metrics: { replies: 0, reposts: 0, likes: 0 },
          },
        ],
      },
    });

    const tally = page.find('[data-test="publications-tally"]').text();
    expect(tally, `the list states only its own count: "${tally}"`).toMatch(/\d+\s+des\s+\d+/);
  });
});


describe('what a reader opened belongs to the list it was opened in', () => {
  it('keeps the open row when the list under it changes and still carries it', async () => {
    const page = mount(TopicMapTable, { props });
    await page.findAll('[data-test="open-publications"]')[0]!.trigger('click');
    expect(page.find('.rdp-topic-map__publications-row').exists()).toBe(true);

    // Another publisher list: the same keyword, other publications. The
    // reading stays where the reader put it and is asked for again, which is
    // what a reader comparing two lists came for.
    await page.setProps({
      rows: props.rows.map((row) => ({ ...row, articles: row.articles + 1 })),
    });
    expect(page.find('.rdp-topic-map__publications-row').exists()).toBe(true);
  });
});

describe('TopicMap — showing and hiding who holds the titles', () => {
  const holders = [
    {
      id: 'someone',
      label: 'Someone',
      kind: 'person' as const,
      holds: [{ what: 'mediapart.fr', share: 100 }],
      source: 'https://github.com/mdiplo/Medias_francais',
      asOf: '2024-12-17',
      recorded: '2026-12-29',
    },
  ];

  const held = { ...props, holders };

  it('offers no such choice where no holding is recorded', () => {
    expect(mount(TopicMapPlot, { props }).find('[data-test="holding"]').exists()).toBe(false);
  });

  it('offers the choice, and draws them, where a holding is recorded', () => {
    const page = mount(TopicMapPlot, { props: held });

    expect(page.find('[data-test="holding"]').exists()).toBe(true);
    expect(page.findAll('[data-test="holder"]').length).toBe(1);
  });

  it('names the holder, so a square is somebody rather than a mark', () => {
    const page = mount(TopicMapPlot, { props: held });

    expect(page.find('[data-test="holder-name"]').text()).toBe('Someone');
  });

  it('opens drawn as it is told, and follows when told otherwise', async () => {
    const page = mount(TopicMapPlot, { props: { ...held, arrangement: 'volume', holding: 'hidden' } });
    const drawn = () => page.find('svg[data-arrangement]').attributes('data-arrangement');

    expect(drawn()).toBe('volume');
    expect(page.findAll('[data-test="holder"]').length).toBe(0);

    await page.setProps({ arrangement: 'holders', holding: undefined });
    expect(drawn()).toBe('holders');
    expect(page.findAll('[data-test="holder"]').length).toBe(1);

    await page.setProps({ arrangement: undefined });
    expect(drawn()).toBe('reading');
    expect(page.emitted('arrange')).toBeUndefined();
  });

  it('says what the reader chose, for the page to keep', async () => {
    const page = mount(TopicMapPlot, { props: held });

    await page.find('[data-test="arrangement"] input[value="families"]').setValue(true);
    await page.findAll('[data-test="holding"] input[type="radio"]')[1]!.setValue(true);

    expect(page.emitted('arrange')).toEqual([['families']]);
    expect(page.emitted('holding')).toEqual([['hidden']]);
  });

  it('falls back to proximity when asked to arrange by holders it has none of', () => {
    const page = mount(TopicMapPlot, { props: { ...props, arrangement: 'holders' } });

    expect(page.find('svg[data-arrangement]').attributes('data-arrangement')).toBe('reading');
  });

  it('takes them away when the reader asks, and the lines with them', async () => {
    const page = mount(TopicMapPlot, { props: held });
    const radios = page.findAll('[data-test="holding"] input[type="radio"]');

    await radios[1]!.setValue(true);

    expect(page.findAll('[data-test="holder"]').length).toBe(0);
    expect(page.findAll('.rdp-topic-map__holding').length).toBe(0);
  });

  it('brings them back', async () => {
    const page = mount(TopicMapPlot, { props: held });
    const radios = page.findAll('[data-test="holding"] input[type="radio"]');

    await radios[1]!.setValue(true);
    await radios[0]!.setValue(true);

    expect(page.findAll('[data-test="holder"]').length).toBe(1);
  });
});

describe('TopicMap — crediting where the holdings were read', () => {
  const holders = [
    {
      id: 'someone',
      label: 'Someone',
      kind: 'person' as const,
      holds: [{ what: 'mediapart.fr', share: 100 }],
      source: 'https://github.com/mdiplo/Medias_francais',
      asOf: '2024-12-17',
      recorded: '2026-12-29',
    },
  ];

  it('credits the source, and links it, where a holding is drawn', () => {
    const credit = mount(TopicMapPlot, { props: { ...props, holders } }).find(
      '[data-test="holding-credit"]',
    );

    expect(credit.exists()).toBe(true);
    expect(credit.find('a').attributes('href')).toBe('https://github.com/mdiplo/Medias_francais');
  });

  it('dates the claim by the source, not by the day it was read', () => {
    // Two years lie between the two, and only the first says whether the
    // holdings still stand.
    const credit = mount(TopicMapPlot, { props: { ...props, holders } }).find(
      '[data-test="holding-credit"]',
    );

    expect(credit.text()).toContain('2024');
  });

  it('credits an older source apart, for the holders it vouches for', () => {
    const newer = { ...holders[0]!, id: 'newer', label: 'Newer', source: 'https://example.org/map', asOf: '2027-01-01' };
    const credits = mount(TopicMapPlot, {
      props: { ...props, holders: [...holders, newer] },
    }).findAll('[data-test="holding-credit"]');

    expect(credits.map((one) => one.find('a').attributes('href'))).toEqual([
      'https://example.org/map',
      'https://github.com/mdiplo/Medias_francais',
    ]);
    expect(credits[0]!.text()).toContain('2027');
    expect(credits[1]!.text()).toContain('Someone');
    expect(credits[1]!.text()).toContain('2024');
  });

  it('credits nothing where no holding is recorded', () => {
    expect(
      mount(TopicMapPlot, { props }).find('[data-test="holding-credit"]').exists(),
    ).toBe(false);
  });
});

describe('TopicMap — the line from a holder to what it holds', () => {
  const holders = [
    {
      id: 'someone',
      label: 'Someone',
      kind: 'person' as const,
      holds: [{ what: 'mediapart.fr', share: 100 }],
      source: 'https://github.com/mdiplo/Medias_francais',
      asOf: '2024-12-17',
      recorded: '2026-12-29',
    },
  ];

  it('draws one line per title held', () => {
    const page = mount(TopicMapPlot, { props: { ...props, holders } });

    expect(page.findAll('[data-test="holding-tie"]').length).toBe(1);
  });

  it('marks the line with its holder, so it is read as holding and not as a subject tie', () => {
    const tie = mount(TopicMapPlot, { props: { ...props, holders } }).find(
      '[data-test="holding-tie"]',
    );

    expect(tie.attributes('data-kind')).toBe('person');
  });

  it('says in words what the line joins', () => {
    const tie = mount(TopicMapPlot, { props: { ...props, holders } }).find(
      '[data-test="holding-tie"]',
    );

    expect(tie.find('title').text()).toContain('Someone');
    expect(tie.find('title').text()).toContain('mediapart.fr');
  });
});

describe('TopicMap — arranging the map around who holds the titles', () => {
  const holders = [
    {
      id: 'someone',
      label: 'Someone',
      kind: 'person' as const,
      holds: [{ what: 'mediapart.fr', share: 100 }],
      source: 'https://github.com/mdiplo/Medias_francais',
      asOf: '2024-12-17',
      recorded: '2026-12-29',
    },
  ];

  const choices = (page: ReturnType<typeof mount>): string[] =>
    page.findAll('[data-test="arrangement"] label').map((one) => one.text());

  it('offers the arrangement where a holding is recorded', () => {
    const page = mount(TopicMapPlot, { props: { ...props, holders } });

    expect(choices(page).some((label) => /actionnaire/i.test(label))).toBe(true);
  });

  it('offers it nowhere else, because there would be nothing to gather by', () => {
    const page = mount(TopicMapPlot, { props });

    expect(choices(page).some((label) => /actionnaire/i.test(label))).toBe(false);
  });

  it('records the reader\u2019s choice on the drawing', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, holders } });
    const chosen = page
      .findAll('[data-test="arrangement"] input[type="radio"]')
      .at(-1)!;

    await chosen.setValue(true);

    expect(page.find('svg').attributes('data-arrangement')).toBe('holders');
  });
});

describe('TopicMap — reading what a holder’s titles published', () => {
  const holders = [
    {
      id: 'someone',
      label: 'Someone',
      kind: 'person' as const,
      holds: [{ what: 'mediapart.fr', share: 100 }, { what: 'afp.com' }],
      source: 'https://github.com/mdiplo/Medias_francais',
      asOf: '2024-12-17',
      recorded: '2026-12-29',
    },
  ];

  it('asks for every subject its titles carried, and no other', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, holders } });

    await page.find('[data-test="holder"]').trigger('click');

    const asked = page.emitted('open')?.at(-1)?.[0] as { key: string; subjects: number[] };
    const its = (props.ties ?? [])
      .filter((tie) => tie.handle === 'mediapart.fr' || tie.handle === 'afp.com')
      .map((tie) => tie.to);

    expect(asked.subjects.toSorted()).toEqual([...new Set(its)].toSorted());
  });

  it('asks under a key of its own, so a title and its holder are told apart', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, holders } });

    await page.find('[data-test="holder"]').trigger('click');

    const asked = page.emitted('open')?.at(-1)?.[0] as { key: string };

    expect(asked.key).toBe('detenteur-someone');
  });

  it('names the holder, not one of its titles, over the list', async () => {
    const page = mount(TopicMapPlot, {
      props: {
        ...props,
        holders,
        publications: {
          key: 'detenteur-someone',
          posts: [
            {
              id: '1',
              authorName: 'Mediapart',
              authorHandle: 'mediapart.fr',
              body: 'un article',
              publishedAt: new Date('2026-03-02T09:00:00Z'),
              metrics: { replies: 1, reposts: 2, likes: 3 },
            },
          ],
        },
      },
    });
    await nextTick();

    expect(page.find('[data-test="reading"]').text()).toContain('Someone');
  });
});

describe('TopicMap — the page describing a holder', () => {
  const withPage = {
    id: 'someone',
    label: 'Someone',
    kind: 'person' as const,
    holds: [{ what: 'mediapart.fr', share: 100 }],
    source: 'https://github.com/mdiplo/Medias_francais',
    asOf: '2024-12-17',
    recorded: '2026-12-29',
    wikipedia: 'https://fr.wikipedia.org/wiki/Someone',
  };

  const posts = [
    {
      id: '1',
      authorName: 'Mediapart',
      authorHandle: 'mediapart.fr',
      body: 'un article',
      publishedAt: new Date('2026-03-02T09:00:00Z'),
      metrics: { replies: 1, reposts: 2, likes: 3 },
    },
  ];

  it('links the holder’s name to the page describing it', async () => {
    const page = mount(TopicMapPlot, {
      props: {
        ...props,
        holders: [withPage],
        publications: { key: 'detenteur-someone', posts },
      },
    });
    await nextTick();

    const link = page.find('[data-test="holder-page"]');

    expect(link.exists()).toBe(true);
    expect(link.attributes('href')).toBe('https://fr.wikipedia.org/wiki/Someone');
    expect(link.text()).toContain('Someone');
  });

  it('writes the name plainly where no page was matched', async () => {
    const { wikipedia: _unused, ...bare } = withPage;
    const page = mount(TopicMapPlot, {
      props: { ...props, holders: [bare], publications: { key: 'detenteur-someone', posts } },
    });
    await nextTick();

    expect(page.find('[data-test="holder-page"]').exists()).toBe(false);
    expect(page.find('[data-test="reading"]').text()).toContain('Someone');
  });
});

describe('TopicMap — choosing which refinements apply', () => {
  it('declares each applied finish on the drawing, so styling can answer it', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, finishes: ['ties', 'rings'] } });
    await nextTick();

    const plot = page.find('.rdp-topic-map__plot');

    expect(plot.attributes('data-finish-ties')).toBe('true');
    expect(plot.attributes('data-finish-rings')).toBe('true');
    expect(plot.attributes('data-finish-volume')).toBe('false');
  });

  it('offers no switches at all: the view settles the finishes', async () => {
    const page = mount(TopicMapPlot, { props });
    await nextTick();

    expect(page.find('[data-test="finish"]').exists()).toBe(false);
    expect(page.findAll('input[type="checkbox"]')).toHaveLength(0);
  });

  it('draws no legend, the map being read from the marks themselves', async () => {
    const page = mount(TopicMapPlot, { props });
    await nextTick();

    expect(page.find('[data-test="map-legend"]').exists()).toBe(false);
  });

  it('still lets a caller insist, so a deep link can say something else', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, finishes: ['ties'] } });
    await nextTick();

    const plot = page.find('.rdp-topic-map__plot');

    expect(plot.attributes('data-finish-ties')).toBe('true');
    expect(plot.attributes('data-finish-rings')).toBe('false');
  });

  it('takes the finishes from the view when told of none', async () => {
    const page = mount(TopicMapPlot, { props });
    await nextTick();

    const plot = page.find('.rdp-topic-map__plot');
    // The plot opens on proximity, with the holders drawn.
    const asked = finishesFor({ arrangement: 'reading', holding: 'shown' });

    for (const finish of FINISHES) {
      expect(plot.attributes(`data-finish-${finish}`)).toBe(
        asked.has(finish) ? 'true' : 'false',
      );
    }
  });
});

describe('TopicMap — the finishes that redraw rather than restyle', () => {
  const holders = [
    {
      id: 'someone',
      label: 'Someone',
      kind: 'person' as const,
      holds: [{ what: 'mediapart.fr', share: 100 }],
      source: 'https://github.com/mdiplo/Medias_francais',
      asOf: '2024-12-17',
      recorded: '2026-12-29',
    },
  ];

  it('ranks each subject by volume so a shade can say how much', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, finishes: ['volume'] } });
    await nextTick();

    const steps = page.findAll('[data-test="dot"]').map((dot) => dot.attributes('data-volume'));

    expect(steps.every((step) => step !== undefined)).toBe(true);
    expect(new Set(steps).size).toBeGreaterThan(1);
  });

  it('says nothing of volume when that finish is withheld', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, finishes: [] } });
    await nextTick();

    expect(page.find('[data-test="dot"]').attributes('data-volume')).toBeUndefined();
  });

  it('explains its marks in a legend, naming each kind of holder it drew', async () => {
    const page = mount(TopicMapPlot, {
      props: { ...props, holders, holding: 'shown', finishes: ['legend'] },
    });
    await nextTick();

    const legend = page.find('[data-test="map-legend"]');

    expect(legend.exists()).toBe(true);
    // The kind of holder is painted on the tie; told in words it stops
    // being something only colour says.
    expect(legend.text().toLowerCase()).toContain('personne');
  });

  it('withholds the legend when it is not asked for', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, holders, finishes: [] } });
    await nextTick();

    expect(page.find('[data-test="map-legend"]').exists()).toBe(false);
  });
});

describe('TopicMap — a picked subject leads to its row in the table', () => {
  it('links the name to the subjects reading, at that subject', async () => {
    const page = mount(TopicMapReading, {
      props: {
        at: { name: 'loup', articles: 4, keywords: [], about: '' },
        subjectAt: '?onglet=sujets#sujet-7',
        cards: [],
        open: true,
      },
    });
    await nextTick();

    const link = page.find('[data-test="subject-elsewhere"]');

    expect(link.exists()).toBe(true);
    expect(link.attributes('href')).toBe('?onglet=sujets#sujet-7');
  });

  it('says nothing of a row when none was named', async () => {
    const page = mount(TopicMapReading, {
      props: {
        at: { name: 'loup', articles: 4, keywords: [], about: '' },
        cards: [],
        open: true,
      },
    });
    await nextTick();

    expect(page.find('[data-test="subject-elsewhere"]').exists()).toBe(false);
  });
});
