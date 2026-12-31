// @vitest-environment happy-dom
//
// A subject is drawn as a ring, not a disc: the colour of the ring says which
// family it belongs to, its size says what the keyword carried, and the
// drawing is seen through rather than covered by its marks.
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TopicMapPlot from '../../src/components/TopicMapPlot.vue';
import { styleSheet } from './_styles';

const family = (id: number, articles: number) => ({
  id,
  label: `famille ${id}`,
  articles,
});

const props = {
  figureId: 'carte-des-sujets',
  caption: 'Carte des sujets — 2025 / 2026',
  years: [2025, 2026] as [number, number],
  articles: 6543,
  regions: 60,
  // Twelve families, widest first by the articles they carried, and a dot in
  // each: the map's own shape, where eleven hues have to cover twelve.
  dots: Array.from({ length: 12 }, (_, i) => ({
    id: i,
    label: `sujet ${i}`,
    cx: 10 + i * 5,
    cy: 10 + i * 3,
    r: 4,
    articles: 120 - i * 10,
    family: i,
  })),
  links: [],
  families: Array.from({ length: 12 }, (_, i) => family(i, 1200 - i * 100)),
  locale: 'fr-FR' as const,
};

// Braces are matched rather than counted to the first one: these rules nest
// a media query, and stopping at its close hides everything after it.
const ruleFor = (selector: string): string => {
  const sheet = styleSheet();
  const at = sheet.indexOf(`${selector} {`);
  if (at < 0) return '';
  let depth = 0;
  for (let i = sheet.indexOf('{', at); i < sheet.length; i += 1) {
    if (sheet[i] === '{') depth += 1;
    if (sheet[i] === '}') {
      depth -= 1;
      if (depth === 0) return sheet.slice(at, i + 1);
    }
  }
  return '';
};

describe('a subject is a ring in its family’s colour', () => {
  it('draws the mark hollow, so what it covers is still read', () => {
    const rule = ruleFor('.rdp-topic-map__dot');

    // A wash of the family's own colour inside, at the strength a fill is
    // allowed on a chart: enough for the mark to be a shape rather than an
    // outline, light enough to read what it covers.
    expect([...rule.matchAll(/\bfill: ([^;]+);/g)].map(([, value]) => value)).toEqual([
      'var(--family-ink, var(--color-light-grey, #596977))',
    ]);
    expect(rule).toMatch(/fill-opacity: 0\.12/);
    expect(rule).toMatch(/stroke: var\(--family-ink/);
    expect(rule).toMatch(/stroke-width: 2/);
    // Two pixels on screen, whatever width the page gives the figure.
    expect(rule).toMatch(/vector-effect: non-scaling-stroke/);
    // A ring with nothing inside it takes a press only on the ring itself:
    // the mark has to claim the disc it draws, as the filled mark did.
    expect(rule).toMatch(/pointer-events: all/);
  });

  it('gives a hue to every family but the one that carried least', () => {
    const page = mount(TopicMapPlot, { props });
    const slots = page.findAll('[data-test="dot"]').map((dot) => dot.attributes('data-family-slot'));

    expect(slots).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', undefined]);
  });

  it('holds eleven hues apart on the review’s own ground', () => {
    const sheet = styleSheet();
    const hues = [...sheet.matchAll(/data-family-slot='(\d+)'\] \{\s*--family-ink: (#[0-9a-f]{6})/g)];

    expect(hues.map(([, slot]) => slot)).toEqual(Array.from({ length: 11 }, (_, i) => String(i + 1)));
    expect(new Set(hues.map(([, , hue]) => hue)).size).toBe(11);
    // Ordered by how well each stands on the grey, so the widest families
    // wear the clearest hues. Measured all-pairs: ΔE 8.4 under colour
    // blindness, 15.9 under full colour vision, every hue at 3:1 or better.
    expect(hues[0]?.[2]).toBe('#7f400c');
    expect(hues[10]?.[2]).toBe('#916ffd');
  });

  it('leaves the family that carried least a grey of the page’s own', () => {
    expect(ruleFor('.rdp-topic-map__dot')).toMatch(/--family-ink,\s*var\(--color-light-grey/);
  });

  it('marks the subject being read by more than its colour', () => {
    const rule = ruleFor(".rdp-topic-map__dot[data-read='true']");

    expect(rule).toMatch(/stroke-width: 4/);
    // Its wash deepens past every other mark's, so the open subject is told
    // by weight and by strength, never by colour alone.
    expect(rule).toMatch(/fill-opacity: 0\.35/);
  });

  it('dims the wash with the ring when a mark is set aside', () => {
    expect(ruleFor('.rdp-topic-map__dot--aside')).toMatch(/fill-opacity: 0\.05/);
  });

  it('sets a mark aside by its ring, which is all the mark it has', () => {
    expect(ruleFor('.rdp-topic-map__dot--aside')).toMatch(/stroke-opacity: 0\.3/);
  });

  it('draws the ring in the system’s own ink under forced colours', () => {
    // Four blocks answer forced colours; the map's is the one naming a dot.
    const sheet = styleSheet();
    const at = sheet.indexOf('.rdp-topic-map__dot {\n            stroke: CanvasText');
    expect(at, 'no forced-colours rule for the map').toBeGreaterThan(0);
    expect(sheet.lastIndexOf('@media (forced-colors: active)', at)).toBeGreaterThan(0);
    expect(sheet.slice(at, at + 120)).toMatch(/stroke: CanvasText;\s*fill: none/);
  });

  it('offers no bench of other renderings', () => {
    const page = mount(TopicMapPlot, { props });

    expect(page.find('[data-test="node-ink"]').exists()).toBe(false);
    expect(page.find('.rdp-topic-map__plot').attributes('data-fill')).toBeUndefined();
    expect(styleSheet()).not.toContain("data-fill='");
  });
});
