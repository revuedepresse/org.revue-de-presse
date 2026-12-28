// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import TwoPresses from '../../src/components/TwoPresses.vue';

const __dirname = dirname(fileURLToPath(import.meta.url));

const side = (label: string, handle: string, title: string, width = 100) => ({
  label,
  handle,
  title,
  width,
});

const period = (label: string) => ({
  index: 0,
  label,
  height: 100,
  leader: 0 as const,
  title: `${label} — 1 000 relais`,
  sides: [side('Presse établie', 'lemonde.fr', label), side('Coop', 'basta.media', label, 50)],
  verdict: 'relayées à parts égales',
});

const props = {
  heading: 'Revue de l’année 2026',
  note: 'note',
  views: [
    { grain: 'week', label: 'Semaine', periods: [period('semaine 1'), period('semaine 2')] },
  ],
};

const page = () => mount(TwoPresses, { props, attachTo: document.body });

describe('the review answers the keys its own help lists', () => {
  it('widens the map on F11, rather than letting the browser take the screen', async () => {
    const review = page();
    const main = review.find('[data-test="weeks"]');

    expect(main.classes()).not.toContain('rdp-presses--spread');
    await main.trigger('keydown', { key: 'F11' });
    expect(main.classes()).toContain('rdp-presses--spread');
    await main.trigger('keydown', { key: 'F11' });
    expect(main.classes()).not.toContain('rdp-presses--spread');
  });

  it('opens the shortcuts on ?, and names the keys it answers', async () => {
    const review = page();

    expect(review.find('[data-test="shortcuts"]').exists()).toBe(false);
    await review.find('[data-test="weeks"]').trigger('keydown', { key: '?' });

    const help = review.find('[data-test="shortcuts"]');
    expect(help.exists()).toBe(true);
    const said = help.text();
    for (const key of ['F11', '?', 'Échap', '←', '→']) {
      expect(said, key).toContain(key);
    }
  });

  it('closes the shortcuts on Escape, leaving the map as it was', async () => {
    const review = page();
    const main = review.find('[data-test="weeks"]');

    await main.trigger('keydown', { key: 'F11' });
    await main.trigger('keydown', { key: '?' });
    await main.trigger('keydown', { key: 'Escape' });

    expect(review.find('[data-test="shortcuts"]').exists()).toBe(false);
    expect(main.classes(), 'the widened map outlives the dialog').toContain('rdp-presses--spread');
  });

  it('narrows the map on Escape once no dialog is open', async () => {
    const review = page();
    const main = review.find('[data-test="weeks"]');

    await main.trigger('keydown', { key: 'F11' });
    await main.trigger('keydown', { key: 'Escape' });

    expect(main.classes()).not.toContain('rdp-presses--spread');
  });

  it('says a key opens the help, where a reader meets the control', async () => {
    const review = page();
    const opener = review.find('[data-test="shortcuts-open"]');

    expect(opener.exists()).toBe(true);
    await opener.trigger('click');
    expect(review.find('[data-test="shortcuts"]').exists()).toBe(true);
  });
});

describe('the widened map keeps its controls off the edge', () => {
  it('holds the back link a gutter clear of the window', () => {
    const css = readFileSync(join(__dirname, '../../src/styles/components.css'), 'utf8');
    const rule = /\.rdp-topic-map__back\s*\{[^}]*\}/.exec(css)?.[0] ?? '';

    expect(rule, 'no .rdp-topic-map__back rule').not.toBe('');
    // Widened, the measure is the whole window and the centring term falls to
    // nothing: the floor is what keeps the control off the edge.
    expect(rule).toMatch(/inset-inline-end:\s*max\(\s*var\(--review-gutter\)/);
  });
});
