// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import TopicMapTable from '../../src/components/TopicMapTable.vue';
import { stylesFor } from './_styles';

const row = {
  id: 1,
  label: 'justice',
  articles: 7,
  carriers: 1,
  share: 0.5,
  delta: 2,
  direction: 'up' as const,
  years: [
    { year: 2025, articles: 2 },
    { year: 2026, articles: 5 },
  ],
  outlets: [{ handle: 'arretsurimages.net', articles: 7 }],
  othersArticles: 0,
};

const table = (reloading: boolean) =>
  mount(TopicMapTable, {
    props: {
      figureId: 'carte',
      caption: 'Les mots-clefs',
      years: [2025, 2026],
      rows: [row],
      reloading,
      locale: 'fr-FR' as const,
    },
  });

describe('the table says it is being redrawn only when the wait can be read', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('says nothing for a redraw that answers in a tenth of a second', async () => {
    const page = table(true);

    await vi.advanceTimersByTimeAsync(200);
    await page.vm.$nextTick();

    expect(page.find('[data-test="table-loading"]').exists()).toBe(false);
  });

  it('says it once the redraw has kept the reader waiting', async () => {
    const page = table(true);

    await vi.advanceTimersByTimeAsync(400);
    await page.vm.$nextTick();

    expect(page.find('[data-test="table-loading"]').exists()).toBe(true);
  });

  it('marks the table busy from the start, whatever it says above it', () => {
    // What a screen reader is told does not wait: only the strip does.
    expect(table(true).get('.rdp-topic-map__scroller').attributes('aria-busy')).toBe('true');
  });
});

describe('what the table says about a redraw never moves the table', () => {
  const map = () => stylesFor('Topic map');

  it('draws the strip over the table rather than above it', () => {
    expect(map()).toMatch(/\.rdp-topic-map__reloading \{[^}]*position: absolute/);
  });

  it('gives the strip a box of its own to be placed in', () => {
    expect(map()).toMatch(/\.rdp-topic-map__redrawing \{[^}]*position: relative/);
  });

  it('paints the review’s own ground behind it, so the rows do not read through', () => {
    expect(map()).toMatch(/\.rdp-topic-map__reloading \{[^}]*background: var\(--color-review-background/);
  });
});

describe('the panel holds its height without stretching what it holds', () => {
  it('packs the panel’s rows at its top, so the held height is empty room', () => {
    // The panel is a grid with a min-block-size pinned to the height it had
    // while the next list is fetched. A grid with more room than its rows
    // need hands the room to the rows: every line inside it then moves, and
    // moves back when the hold is released.
    const rule = stylesFor('Topic map');
    const at = rule.indexOf('.rdp-topic-map__reading {');
    expect(at, 'the panel has a rule').toBeGreaterThan(-1);
    const panel = rule.slice(at, rule.indexOf('}', at) + 1);

    expect(panel).toMatch(/min-block-size: var\(--reading-standing/);
    expect(panel).toMatch(/align-content: start/);
  });
});
