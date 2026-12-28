// @vitest-environment happy-dom
//
// A temporary bench: seven ways to ink a node, one of which is what the page
// ships today, so the six alternatives can be looked at side by side and one
// of them chosen. The whole file goes when the choice is made.
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TopicMapPlot from '../../src/components/TopicMapPlot.vue';
import { styleSheet } from './_styles';

const props = {
  figureId: 'carte-des-sujets',
  caption: 'Carte des sujets — 2025 / 2026',
  years: [2025, 2026] as [number, number],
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
      family: 3,
      years: [
        { year: 2025, articles: 147 },
        { year: 2026, articles: 101 },
      ],
    },
    {
      id: 1,
      label: 'grève, syndicats',
      cx: 80,
      cy: 70,
      r: 4,
      articles: 100,
      family: 1,
      years: [
        { year: 2025, articles: 40 },
        { year: 2026, articles: 60 },
      ],
    },
    { id: 2, label: 'budget', cx: 50, cy: 30, r: 3, articles: 60, family: 7 },
    { id: 3, label: 'climat', cx: 30, cy: 60, r: 3, articles: 40, family: 9 },
  ],
  links: [],
  families: [
    { id: 3, label: 'International', articles: 600 },
    { id: 1, label: 'Social', articles: 400 },
    { id: 7, label: 'Économie', articles: 200 },
    { id: 9, label: 'Environnement', articles: 100 },
  ],
  locale: 'fr-FR' as const,
};

const bench = () => mount(TopicMapPlot, { props });

const choose = async (page: ReturnType<typeof bench>, key: string): Promise<void> => {
  const picker = page.find('[data-test="node-ink"] select');
  await picker.setValue(key);
  await page.vm.$nextTick();
};

describe('the bench of node renderings', () => {
  it('offers the seven renderings and starts on the one the page ships', () => {
    const page = bench();
    const options = page.findAll('[data-test="node-ink"] option').map((one) => one.attributes('value'));

    expect(options).toEqual(['plein', 'cerne', 'creux', 'annees', 'trame', 'relief', 'familles']);
    expect(page.find('[data-test="node-ink"] select').element.value).toBe('plein');
    expect(page.find('.rdp-topic-map__plot').attributes('data-fill')).toBe('plein');
  });

  it('inks the drawing the way the bench is set', async () => {
    const page = bench();
    for (const key of ['cerne', 'creux', 'annees', 'trame', 'relief', 'familles']) {
      await choose(page, key);
      expect(page.find('.rdp-topic-map__plot').attributes('data-fill')).toBe(key);
    }
  });

  it('draws nothing extra for the renderings CSS alone can do', () => {
    const page = bench();

    expect(page.findAll('[data-test="node-year"]')).toHaveLength(0);
    expect(page.findAll('[data-test="node-screen"]')).toHaveLength(0);
    expect(page.findAll('[data-test="node-sheen"]')).toHaveLength(0);
  });

  it('splits a node by year, over the share the first year held', async () => {
    const page = bench();
    await choose(page, 'annees');

    // Two of the four dots carry a year breakdown; a dot without one is
    // left whole rather than drawn as a guess.
    const wedges = page.findAll('[data-test="node-year"]');
    expect(wedges).toHaveLength(2);
    // Gaza: 101 of 248 in the later year, so the wedge turns 147 degrees.
    expect(wedges[0]?.attributes('d')).toMatch(/^M 10 3 A 7 7 0 /);
    expect(wedges[0]?.attributes('data-share')).toBe('0.41');
    expect(wedges[1]?.attributes('data-share')).toBe('0.6');
  });

  it('screens a node rather than filling it, one screen to a shade', async () => {
    const page = bench();
    await choose(page, 'trame');

    const screens = page.findAll('[data-test="node-screen"]');
    expect(screens).toHaveLength(5);
    expect(screens.map((one) => one.attributes('id'))).toEqual([
      'carte-des-sujets-trame-0',
      'carte-des-sujets-trame-1',
      'carte-des-sujets-trame-2',
      'carte-des-sujets-trame-3',
      'carte-des-sujets-trame-4',
    ]);
    // The screen is named per figure, which no stylesheet can spell, so the
    // mark carries its own screen.
    const dot = page.findAll('[data-test="dot"]')[0];
    expect(dot?.attributes('style')).toContain('url(#carte-des-sujets-trame-');
  });

  it('lights a node from its own centre, one gradient to a shade', async () => {
    const page = bench();
    await choose(page, 'relief');

    expect(page.findAll('[data-test="node-sheen"]')).toHaveLength(5);
    const dot = page.findAll('[data-test="dot"]')[0];
    expect(dot?.attributes('style')).toContain('url(#carte-des-sujets-relief-');
  });

  it('gives every family a hue of its own, widest family first', async () => {
    const page = bench();
    await choose(page, 'familles');

    const slots = page.findAll('[data-test="dot"]').map((dot) => dot.attributes('data-family-slot'));
    expect(slots).toEqual(['1', '2', '3', '4']);
  });

  it('holds twelve hues apart, and says so in the sheet', () => {
    const sheet = styleSheet();
    const hues = [...sheet.matchAll(/data-family-slot='(\d+)'\] \{\s*fill: (#[0-9a-f]{6})/g)];

    expect(hues.map(([, slot]) => slot)).toEqual(
      Array.from({ length: 12 }, (_, i) => String(i + 1)),
    );
    // Measured all-pairs on the review's own ground: ΔE 9.0 under colour
    // blindness and 16.1 under full colour vision, both above the floors.
    expect(new Set(hues.map(([, , hue]) => hue)).size).toBe(12);
    expect(hues[0]?.[2]).toBe('#742894');
  });

  it('rings a node in the page’s own ground, and washes it hollow', () => {
    const sheet = styleSheet();

    expect(sheet).toMatch(
      /data-fill='cerne'[^{]*\.rdp-topic-map__dot:not\(\[data-read='true'\]\) \{[^}]*stroke: var\(--color-review-background\)/,
    );
    expect(sheet).toMatch(/data-fill='creux'[^{]*\{[^}]*fill-opacity: 0\.12/);
    // Two pixels on screen, not two units of a drawing that is scaled to
    // whatever room the page gives it.
    for (const way of ['cerne', 'creux', 'trame']) {
      expect(sheet).toMatch(
        new RegExp(`data-fill='${way}'[^{]*\\{[^}]*vector-effect: non-scaling-stroke`),
      );
    }
    // The node a reader opened keeps its own ring in every rendering.
    expect(sheet).not.toMatch(/data-fill='[a-z]+'[^{]*\.rdp-topic-map__dot \{[^}]*stroke:/);
  });
});
