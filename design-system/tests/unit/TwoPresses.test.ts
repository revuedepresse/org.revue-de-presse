// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TwoPresses from '../../src/components/TwoPresses.vue';

const side = (label: string, handle: string, quote: string, width = 100) => ({
  label,
  tally: '70 articles, 10\u202f685 relais',
  width,
  articles: [
    { handle, quote, href: `/2026-11-05/actualites-du-jeudi-5-novembre-2026`, day: '2026-11-05' },
  ],
});

const weeks = [
  {
    week: 45,
    label: 'semaine du 2 novembre 2026',
    height: 100,
    leader: 0 as const,
    title: 'semaine du 2 novembre 2026 — 18\u202f616 relais',
    sides: [
      side('Presse établie', 'humanite.fr', 'Cnews expulsée'),
      side('Presse indépendante', 'bonpote.com', 'La pétition', 74),
    ],
    verdict: 'Presse établie, +35 % de relais',
    echo: {
      label: 'la même semaine en 2025',
      sides: [
        side('Presse établie', 'afp.com', 'Un an plus tôt'),
        { label: 'Presse indépendante', tally: 'rien de collecté', width: 0, articles: [] },
      ],
    },
  },
  {
    week: 46,
    label: 'semaine du 9 novembre 2026',
    height: 40,
    leader: 1 as const,
    title: 'semaine du 9 novembre 2026 — 7\u202f400 relais',
    sides: [
      side('Presse établie', 'lemonde.fr', 'Autre semaine'),
      side('Presse indépendante', 'basta.media', 'Autre enquête', 50),
    ],
    verdict: 'relayées à parts égales',
  },
];

const months = [
  {
    index: 11,
    label: 'novembre 2026',
    height: 100,
    leader: 0 as const,
    title: 'novembre 2026 — 42\u202f000 relais',
    sides: [
      side('Presse établie', 'humanite.fr', 'Le mois entier'),
      side('Presse indépendante', 'bonpote.com', 'Le mois vu autrement', 80),
    ],
    verdict: 'Presse établie, +22 % de relais',
  },
];

const props = {
  heading: 'Deux presses, côte à côte',
  note: 'Deux listes.',
  views: [
    { grain: 'week', label: 'Semaine', periods: weeks },
    { grain: 'month', label: 'Mois', periods: months },
  ],
};

describe('TwoPresses', () => {
  it('shows the heading and the note', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('Deux presses, côte à côte');
    expect(page.text()).toContain('Deux listes.');
  });

  it('opens on the first week', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('semaine du 2 novembre 2026');
    expect(page.text()).not.toContain('Autre semaine');
  });

  it('names both press worlds, so neither is the default', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('Presse établie');
    expect(page.text()).toContain('Presse indépendante');
  });

  it('quotes an article from each world', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('Cnews expulsée');
    expect(page.text()).toContain('La pétition');
  });

  it('links each quote to the day it ran', () => {
    const page = mount(TwoPresses, { props });
    const links = page.findAll('a').map((a) => a.attributes('href'));
    expect(links).toContain('/2026-11-05/actualites-du-jeudi-5-novembre-2026');
  });

  it('moves to the next week when asked', async () => {
    const page = mount(TwoPresses, { props });
    await page.find('[data-test="next"]').trigger('click');
    expect(page.text()).toContain('semaine du 9 novembre 2026');
    expect(page.text()).toContain('Autre enquête');
  });

  it('walks the weeks with the arrow keys', async () => {
    const page = mount(TwoPresses, { props, attachTo: document.body });
    await page.find('[data-test="weeks"]').trigger('keydown', { key: 'ArrowRight' });
    expect(page.text()).toContain('semaine du 9 novembre 2026');
    await page.find('[data-test="weeks"]').trigger('keydown', { key: 'ArrowLeft' });
    expect(page.text()).toContain('semaine du 2 novembre 2026');
  });

  it('stops at the first week rather than wrapping', async () => {
    const page = mount(TwoPresses, { props });
    await page.find('[data-test="previous"]').trigger('click');
    expect(page.text()).toContain('semaine du 2 novembre 2026');
  });

  it('stops at the last week rather than wrapping', async () => {
    const page = mount(TwoPresses, { props });
    await page.find('[data-test="next"]').trigger('click');
    await page.find('[data-test="next"]').trigger('click');
    expect(page.text()).toContain('semaine du 9 novembre 2026');
  });

  it('says which world was relayed more', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('Presse établie, +35 % de relais');
  });

  it('offers the year before as an echo, folded away', () => {
    const page = mount(TwoPresses, { props });
    const echo = page.find('[data-test="echo"]');
    expect(echo.exists()).toBe(true);
    expect(echo.text()).toContain('la même semaine en 2025');
  });

  it('leaves the echo out of a week the year before did not cover', async () => {
    const page = mount(TwoPresses, { props });
    await page.find('[data-test="next"]').trigger('click');
    expect(page.find('[data-test="echo"]').exists()).toBe(false);
  });

  it('says plainly when a world published nothing', () => {
    const page = mount(TwoPresses, { props });
    expect(page.find('[data-test="echo"]').text()).toContain('rien de collecté');
  });

  it('announces the week it moved to, for a screen reader', async () => {
    const page = mount(TwoPresses, { props });
    await page.find('[data-test="next"]').trigger('click');
    const status = page.find('[role="status"]');
    expect(status.text()).toContain('semaine du 9 novembre 2026');
  });

  it('tells the reader where they are in the year', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('1 / 2');
  });

  it('draws one mark per period, so the whole span is visible at once', () => {
    const page = mount(TwoPresses, { props });
    expect(page.findAll('[data-test="spark"]')).toHaveLength(2);
  });

  it('offers both grains as a choice', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('Regrouper par');
    const labels = page.findAll('.rdp-presses__grain span').map((s) => s.text());
    expect(labels).toEqual(['Semaine', 'Mois']);
  });

  it('shows the months when the month grain is chosen', async () => {
    const page = mount(TwoPresses, { props });
    await page.findAll('input[type="radio"]')[1]!.trigger('change');
    expect(page.text()).toContain('novembre 2026');
    expect(page.text()).toContain('Le mois entier');
    expect(page.findAll('[data-test="spark"]')).toHaveLength(1);
  });

  it('names the step buttons for the grain in use', async () => {
    const page = mount(TwoPresses, { props });
    expect(page.find('[data-test="next"]').text()).toBe('Semaine suivante');
    await page.findAll('input[type="radio"]')[1]!.trigger('change');
    expect(page.find('[data-test="next"]').text()).toBe('Mois suivant');
  });

  it('does not strand the reader past the end of a shorter grain', async () => {
    const page = mount(TwoPresses, { props });
    await page.find('[data-test="next"]').trigger('click');
    await page.findAll('input[type="radio"]')[1]!.trigger('change');
    expect(page.text()).toContain('novembre 2026');
    expect(page.text()).toContain('1 / 1');
  });

  it('scales each week mark by what that week drew', () => {
    const page = mount(TwoPresses, { props });
    const marks = page.findAll('[data-test="spark"]');
    // Week 45 drew 10685 + 7931, week 46 drew less, so the first is the taller.
    expect(marks[0]?.attributes('style')).toContain('100%');
  });

  it('colours each week mark by the press that led it', () => {
    const page = mount(TwoPresses, { props });
    const marks = page.findAll('[data-test="spark"]');
    expect(marks[0]?.classes().join(' ')).toContain('rdp-presses__spark--0');
  });

  it('jumps to a week when its mark is chosen', async () => {
    const page = mount(TwoPresses, { props });
    await page.findAll('[data-test="spark"]')[1]!.trigger('click');
    expect(page.text()).toContain('semaine du 9 novembre 2026');
  });

  it('offers one slider for the whole span, not 95 tab stops', async () => {
    const page = mount(TwoPresses, { props });
    const slider = page.find('input[type="range"]');
    expect(slider.attributes('max')).toBe('1');
    expect(slider.attributes('aria-label')).toContain('Semaine');
    await slider.setValue('1');
    expect(page.text()).toContain('semaine du 9 novembre 2026');
  });

  it('marks the week being read, for anyone scanning the strip', () => {
    const page = mount(TwoPresses, { props });
    const marks = page.findAll('[data-test="spark"]');
    expect(marks[0]?.attributes('aria-current')).toBe('true');
    expect(marks[1]?.attributes('aria-current')).toBeUndefined();
  });

  it('gives each bar a width so the two share one scale', () => {
    const page = mount(TwoPresses, { props });
    const bars = page.findAll('[data-test="bar"]');
    expect(bars[0]?.attributes('style')).toContain('100%');
    expect(bars[1]?.attributes('style')).toContain('74%');
  });
});

describe('TwoPresses — what follows the weeks', () => {
  it('takes a figure after the weeks, inside the review’s own main', () => {
    // The review is the page's only main landmark and carries its own dark
    // ground. A figure rendered as a sibling of this component would sit
    // outside both.
    const page = mount(TwoPresses, {
      props,
      slots: { after: '<figure class="a-figure">placed</figure>' },
    });
    const main = page.find('main.rdp-presses');
    expect(main.find('figure.a-figure').exists()).toBe(true);
  });
});
