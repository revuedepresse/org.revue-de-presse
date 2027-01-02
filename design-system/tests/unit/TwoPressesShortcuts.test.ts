// @vitest-environment happy-dom
import { styleSheet } from './_styles';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import TwoPresses from '../../src/components/TwoPresses.vue';

enableAutoUnmount(afterEach);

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

// Widening belongs to the map, so a test of it opens the map first.
const mapPage = () =>
  mount(TwoPresses, { props: { ...props, reading: 'carte' }, attachTo: document.body });

describe('the review answers the keys its own help lists', () => {
  it('widens the map on F11, rather than letting the browser take the screen', async () => {
    const review = mapPage();
    const main = review.find('[data-test="weeks"]');

    expect(main.classes()).not.toContain('rdp-presses--spread');
    await main.trigger('keydown', { key: 'F11' });
    expect(main.classes()).toContain('rdp-presses--spread');
    await main.trigger('keydown', { key: 'F11' });
    expect(main.classes()).not.toContain('rdp-presses--spread');
  });

  it('opens the shortcuts on ? wherever the focus is, and closes them on a second', async () => {
    const review = page();
    const help = review.find('[data-test="shortcuts"]');
    const ask = async (): Promise<void> => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
      await nextTick();
    };

    expect(help.attributes('open')).toBeUndefined();
    await ask();
    expect(help.attributes('open')).toBeDefined();
    await ask();
    expect(help.attributes('open')).toBeUndefined();
  });

  it.each([
    ['chronologie', ['←', '→', '?', 'Échap']],
    ['carte', ['F11', 'Échap', '?', 'Échap']],
    ['sujets', ['J', '↓', 'K', '↑', 'G G', '⇧ G', 'Entrée', '?', 'Échap']],
  ])('lists on %s only the keys that tab answers', (reading, keys) => {
    const review = mount(TwoPresses, { props: { ...props, reading }, attachTo: document.body });

    expect(review.findAll('[data-test="shortcuts"] kbd').map((key) => key.text())).toEqual(keys);
  });

  it('leaves F11 to the browser away from the map', async () => {
    const review = page();
    await review.find('[data-test="weeks"]').trigger('keydown', { key: 'F11' });

    expect(review.find('[data-test="weeks"]').classes()).not.toContain('rdp-presses--spread');
  });

  it('walks the periods only on the timeline, and never from a field or a tab', async () => {
    const onMap = mapPage();
    await onMap.find('[data-test="weeks"]').trigger('keydown', { key: 'ArrowRight' });
    expect(onMap.emitted('moved')).toBeUndefined();
    onMap.unmount();

    const review = page();
    await review.find('input[type="range"]').trigger('keydown', { key: 'ArrowRight' });
    await review.find('[data-test="weeks"]').trigger('keydown', { key: 'ArrowRight', altKey: true });
    await review.find('[role="tab"]').trigger('keydown', { key: 'ArrowRight' });
    expect(review.emitted('moved')).toBeUndefined();
  });

  it('closes the shortcuts on Escape, leaving the map as it was', async () => {
    const review = mapPage();
    const main = review.find('[data-test="weeks"]');

    await main.trigger('keydown', { key: 'F11' });
    await main.trigger('keydown', { key: '?' });
    await main.trigger('keydown', { key: 'Escape' });

    expect(review.find('[data-test="shortcuts"]').attributes('open')).toBeUndefined();
    expect(main.classes(), 'the widened map outlives the dialog').toContain('rdp-presses--spread');
  });

  it('narrows the map on Escape once no dialog is open', async () => {
    const review = mapPage();
    const main = review.find('[data-test="weeks"]');

    await main.trigger('keydown', { key: 'F11' });
    await main.trigger('keydown', { key: 'Escape' });

    expect(main.classes()).not.toContain('rdp-presses--spread');
  });

  it.each(['chronologie', 'carte', 'sujets'])('offers the help on %s', async (reading) => {
    const review = mount(TwoPresses, { props: { ...props, reading }, attachTo: document.body });
    const opener = review.find('[data-test="shortcuts-open"]');

    expect(opener.element.closest('[role="tabpanel"]'), 'it belongs to no tab').toBeNull();
    await opener.trigger('click');
    expect(review.find('[data-test="shortcuts"]').attributes('open')).toBeDefined();
  });

  it('is a dialog the browser puts in the top layer, not a box in the page', () => {
    // The review's own frame establishes a stacking and containing block, so a
    // panel positioned inside it is clipped by it and painted among its
    // controls. A modal dialog is in the top layer, above all of that, and
    // brings the backdrop, the focus handling and Escape with it.
    const help = page().find('[data-test="shortcuts"]');

    expect(help.element.tagName).toBe('DIALOG');
    expect(help.attributes('closedby'), 'a click outside closes it').toBe('any');
    expect(help.attributes('role'), 'the native modal states its own role').toBeUndefined();
    expect(help.attributes('aria-modal')).toBeUndefined();
  });
});

describe('the shortcuts sheet is opaque and the page behind it is still', () => {
  const css = styleSheet();
  const rule = (selector: string): string =>
    new RegExp(`\\${selector}\\s*\\{[^}]*\\}`).exec(css)?.[0] ?? '';

  it('paints its own surface, so nothing behind shows through', () => {
    const sheet = rule('.rdp-presses__shortcuts');

    expect(sheet, 'no .rdp-presses__shortcuts rule').not.toBe('');
    expect(sheet).toMatch(/background:\s*var\(--color-white\)/);
  });

  it('darkens the page behind through the backdrop the browser gives it', () => {
    expect(css).toMatch(/\.rdp-presses__shortcuts::backdrop\s*\{[^}]*background/);
  });

  it('keeps a scroll inside itself from carrying the page along', () => {
    expect(rule('.rdp-presses__shortcuts')).toMatch(/overscroll-behavior:\s*contain/);
  });

  it('keeps its control in the window’s gutter at any scroll', () => {
    const opener = rule('.rdp-presses__shortcuts-open');

    expect(opener).toMatch(/position:\s*fixed/);
    expect(opener).toMatch(/inset-inline-end:[^;]*var\(--review-gutter\)/);
  });
});

describe('the widened map keeps its controls off the edge', () => {
  it('holds the back link the same short way inside the reading, at either width', () => {
    const css = styleSheet();
    const rule = /\.rdp-topic-map__back\s*\{[^}]*\}/.exec(css)?.[0] ?? '';

    expect(rule, 'no .rdp-topic-map__back rule').not.toBe('');
    // Widened, the measure is the whole window and the centring term falls to
    // nothing, so the max picks the gutter: either way the term names where
    // the reading's edge is, and the margin is added to it rather than being
    // the whole of it. Added to the floor alone, the control touched the
    // border once the map was spread.
    expect(rule).toMatch(
      /inset-inline-end:\s*calc\(\s*max\(var\(--review-gutter\),[^)]*\)[\s\S]*var\(--review-back-margin\)/,
    );
  });
});

describe('the shortcuts sheet in the page’s outline', () => {
  // A dialog in the top layer is still in the document's outline. A second
  // <h1> there gave the review two first-level headings, which is what the
  // accessibility suite counts.
  it('titles itself below the page’s own heading', () => {
    const page = mapPage();
    const title = page.find('.rdp-presses__shortcuts-title');

    expect(title.exists()).toBe(true);
    expect(title.element.tagName).toBe('H2');
    expect(page.findAll('h1')).toHaveLength(1);
  });
});

describe('the way back on a phone', () => {
  // The wrapper was taken out of the fixed position and the link inside it
  // was not, so the reset changed nothing: the link stayed pinned to the
  // foot of the window, over the first card a reader was trying to read.
  it('comes out of the fixed position with its wrapper', () => {
    const css = styleSheet();
    const narrow = /@media \(max-width: 560px\) \{([\s\S]*?)\n        \}/.exec(css)?.[1] ?? '';

    expect(narrow, 'no 560px block found').not.toBe('');
    expect(narrow).toMatch(/\.rdp-topic-map__back\s*\{[^}]*position:\s*static/);
  });
});
