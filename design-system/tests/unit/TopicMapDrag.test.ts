// @vitest-environment happy-dom
import { describe, expect, it, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import TopicMapPlot from '../../src/components/TopicMapPlot.vue';
import TopicMapTable from '../../src/components/TopicMapTable.vue';

const tableProps = {
  figureId: 'carte',
  caption: 'Carte des sujets',
  years: [2025, 2026] as [number, number],
  rows: [
    {
      id: 0,
      label: 'gaza',
      entities: [],
      articles: 10,
      direction: 'up' as const,
      outlets: [],
      years: [
        { year: 2025, articles: 4, engagement: 10 },
        { year: 2026, articles: 6, engagement: 20 },
      ],
    },
  ],
};

// The drawing is a 100×100 viewBox; give it a 100×100 box on screen so a
// client coordinate is a user coordinate and the arithmetic is readable.
beforeEach(() => {
  Element.prototype.getBoundingClientRect = function (): DOMRect {
    return { x: 0, y: 0, width: 100, height: 100, top: 0, left: 0, right: 100, bottom: 100,
      toJSON: () => ({}) } as DOMRect;
  };
});

const props = {
  figureId: 'carte',
  caption: 'Carte des sujets',
  articles: 300,
  regions: 2,
  dots: [
    { id: 0, label: 'gaza', cx: 30, cy: 30, r: 5, articles: 200 },
    { id: 1, label: 'grève', cx: 70, cy: 70, r: 4, articles: 100 },
  ],
  links: [],
  marks: [{ handle: 'afp.com', cx: 50, cy: 50, r: 3, articles: 90 }],
  ties: [{ handle: 'afp.com', to: 0, x1: 50, y1: 50, x2: 30, y2: 30 }],
};

const at = (page: ReturnType<typeof mount>, selector: string) => {
  const node = page.findAll(selector)[0]!;
  return { cx: Number(node.attributes('cx')), cy: Number(node.attributes('cy')) };
};

describe('TopicMapPlot — a reader moves a mark', () => {
  it('follows the pointer while a subject is dragged', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('pointerdown', { clientX: 30, clientY: 30, pointerId: 1 });
    await page.find('svg').trigger('pointermove', { clientX: 80, clientY: 20, pointerId: 1 });
    const moved = at(page, '[data-test="dot"]');
    expect(moved.cx).toBeCloseTo(80, 0);
    expect(moved.cy).toBeCloseTo(20, 0);
  });

  it('leaves the mark where it was dropped, which is the point of moving it', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('pointerdown', { clientX: 30, clientY: 30, pointerId: 1 });
    await page.find('svg').trigger('pointermove', { clientX: 80, clientY: 20, pointerId: 1 });
    await page.find('svg').trigger('pointerup', { pointerId: 1 });
    await page.find('svg').trigger('pointermove', { clientX: 10, clientY: 10, pointerId: 1 });
    const dropped = at(page, '[data-test="dot"]');
    expect(dropped.cx).toBeCloseTo(80, 0);
  });

  it('drags an outlet as readily as a subject', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="outlet"]')[0]!.trigger('pointerdown', { clientX: 50, clientY: 50, pointerId: 1 });
    await page.find('svg').trigger('pointermove', { clientX: 20, clientY: 80, pointerId: 1 });
    const face = page.find('.rdp-topic-map__faceless');
    expect(Number(face.attributes('cx'))).toBeCloseTo(20, 0);
  });

  it('keeps a dragged mark inside the frame', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('pointerdown', { clientX: 30, clientY: 30, pointerId: 1 });
    await page.find('svg').trigger('pointermove', { clientX: 400, clientY: -90, pointerId: 1 });
    const moved = at(page, '[data-test="dot"]');
    expect(moved.cx).toBeLessThanOrEqual(95);
    expect(moved.cy).toBeGreaterThanOrEqual(5);
  });

  it('moves the ties with the mark they are tied to', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('pointerdown', { clientX: 30, clientY: 30, pointerId: 1 });
    await page.find('svg').trigger('pointermove', { clientX: 80, clientY: 20, pointerId: 1 });
    const tie = page.find('[data-test="tie"]');
    expect(Number(tie.attributes('x2'))).toBeCloseTo(80, 0);
  });

  it('puts what a reader moved back when the map is arranged again', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('pointerdown', { clientX: 30, clientY: 30, pointerId: 1 });
    await page.find('svg').trigger('pointermove', { clientX: 80, clientY: 20, pointerId: 1 });
    await page.find('svg').trigger('pointerup', { pointerId: 1 });

    // Picking an arrangement lays the drawing out again, which is what the
    // reader has instead of a control of its own.
    const arrangement = page.findAll('[data-test="arrangement"] input');
    await arrangement[arrangement.length - 1]!.setValue();
    await arrangement[0]!.setValue();

    const back = at(page, '[data-test="dot"]');
    expect(back.cx).toBeCloseTo(30, 0);
    expect(back.cy).toBeCloseTo(30, 0);
  });
});

const sheet = readFileSync(join(process.cwd(), 'src/styles/components.css'), 'utf-8');
const mapBlock = sheet.slice(sheet.indexOf('/* Topic map */'), sheet.indexOf('/* Checkbox */'));

describe('TopicMapPlot — the map under a thumb', () => {
  it('lets a finger scroll the page over the map, and holds only the marks', () => {
    const plot = mapBlock.match(/\.rdp-topic-map__plot \{[^}]*\}/)?.[0] ?? '';
    expect(plot).not.toMatch(/touch-action: none/);
    const marks = mapBlock.match(/\.rdp-topic-map__dot,\s*\.rdp-topic-map__outlet \{[^}]*\}/)?.[0] ?? '';
    expect(marks).toMatch(/touch-action: none/);
  });

  it('names a mark on a tap, since a touch screen has no hover', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('pointerdown', { clientX: 30, clientY: 30, pointerId: 1 });
    expect(page.find('[data-test="reading"]').text()).toContain('gaza');
  });

  it('keeps the name when the finger leaves, so what it holds can be read', async () => {
    const page = mount(TopicMapPlot, { props });
    await page.findAll('[data-test="dot"]')[0]!.trigger('pointerdown', { clientX: 30, clientY: 30, pointerId: 1 });
    await page.find('svg').trigger('pointerup', { pointerId: 1 });
    await page.find('svg').trigger('pointerleave');
    expect(page.find('[data-test="reading"]').text()).toContain('gaza');
  });
});

describe('TopicMapTable — hundreds of cards on a phone', () => {
  it('leaves a card off the render until it is scrolled near', () => {
    expect(mapBlock).toMatch(/\.rdp-topic-map__publication \{[^}]*content-visibility: auto/);
    expect(mapBlock).toMatch(/\.rdp-topic-map__publication \{[^}]*contain-intrinsic-size/);
  });
});

describe('TopicMapTable — the headings on a narrow screen', () => {
  const narrow =
    mapBlock.slice(mapBlock.indexOf('@container (max-width: 30rem)')) ?? '';

  it('lets the columns size themselves, instead of breaking a heading mid-word', () => {
    // Measured on a 390px screen: table-layout: fixed with a 42% subject
    // column left the others about fifty pixels, and "Articles" came out as
    // "Arti cle s".
    expect(narrow).toMatch(/\.rdp-topic-map__table \{[^}]*table-layout: auto/);
    expect(narrow).toMatch(/\.rdp-topic-map__table (thead th|th):first-child \{[^}]*inline-size: auto/);
  });

  it('keeps a heading whole rather than hyphenating it into columns', () => {
    expect(narrow).toMatch(/thead th \{[^}]*overflow-wrap: normal/);
    expect(narrow).toMatch(/thead th \{[^}]*hyphens: none/);
  });
});

describe('TopicMapTable — a table wider than the screen', () => {
  it('scrolls inside its own box rather than widening the page', () => {
    // Columns that size themselves can out-grow a 320px screen; the page
    // must not grow with them, or every other section is pushed sideways.
    expect(mapBlock).toMatch(/\.rdp-topic-map__scroller \{[^}]*overflow-x: auto/);
  });

  it('holds the visually hidden wording it contains, instead of letting it widen the page', () => {
    // Those spans are position: absolute; without a positioned ancestor they
    // anchor to the viewport, escape the scroller's clip and take the page
    // 77px wider than a 320px screen — measured in a browser.
    expect(mapBlock).toMatch(/\.rdp-topic-map__scroller \{[^}]*position: relative/);
  });

  it('lets a keyboard reach the scrolling region, as a pointer can', () => {
    const page = mount(TopicMapTable, { props: tableProps });
    const scroller = page.find('.rdp-topic-map__scroller');
    expect(scroller.attributes('tabindex')).toBe('0');
    // A named <section> is the landmark; it needs no role spelled on top of
    // the element that already carries it.
    expect(scroller.element.tagName).toBe('SECTION');
    expect(scroller.attributes('aria-label')).toBe(tableProps.caption);
  });
});

describe('TopicMapPlot — a reader moves a holder', () => {
  const holders = [
    {
      id: 'someone',
      label: 'Someone',
      kind: 'person' as const,
      holds: [{ what: 'afp.com', share: 100 }],
      source: 'https://github.com/mdiplo/Medias_francais',
      asOf: '2024-12-17',
      recorded: '2026-12-29',
    },
  ];

  const square = (page: ReturnType<typeof mount>) => {
    const mark = page.find('.rdp-topic-map__holder-mark');

    return { x: Number(mark.attributes('x')), y: Number(mark.attributes('y')) };
  };

  it('follows the pointer, as every other node does', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, holders } });
    const was = square(page);

    await page
      .find('[data-test="holder"]')
      .trigger('pointerdown', { clientX: was.x + 1.6, clientY: was.y + 1.6, pointerId: 1 });
    await page.find('svg').trigger('pointermove', { clientX: 25, clientY: 75, pointerId: 1 });

    const now = square(page);

    expect(now.x + 1.6).toBeCloseTo(25, 0);
    expect(now.y + 1.6).toBeCloseTo(75, 0);
  });

  it('carries its name and its line to what it holds', async () => {
    const page = mount(TopicMapPlot, { props: { ...props, holders } });

    await page
      .find('[data-test="holder"]')
      .trigger('pointerdown', { clientX: 50, clientY: 50, pointerId: 1 });
    await page.find('svg').trigger('pointermove', { clientX: 25, clientY: 75, pointerId: 1 });

    expect(Number(page.find('[data-test="holder-name"]').attributes('y'))).toBeCloseTo(75 - 2.4, 0);
    expect(Number(page.find('[data-test="holding-tie"] line').attributes('x1'))).toBeCloseTo(25, 0);
  });
});
