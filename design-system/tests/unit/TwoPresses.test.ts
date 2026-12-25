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
    sides: [
      side('Presse établie', 'lemonde.fr', 'Autre semaine'),
      side('Presse indépendante', 'basta.media', 'Autre enquête', 50),
    ],
    verdict: 'relayées à parts égales',
  },
];

const props = { heading: '2026, deux presses', note: 'Deux listes.', weeks };

describe('TwoPresses', () => {
  it('shows the heading and the note', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('2026, deux presses');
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

  it('gives each bar a width so the two share one scale', () => {
    const page = mount(TwoPresses, { props });
    const bars = page.findAll('[data-test="bar"]');
    expect(bars[0]?.attributes('style')).toContain('100%');
    expect(bars[1]?.attributes('style')).toContain('74%');
  });
});
