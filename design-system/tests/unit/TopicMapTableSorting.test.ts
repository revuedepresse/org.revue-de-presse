// @vitest-environment happy-dom
//
// The table opens in the order the map drew it. A reader can ask for the
// alphabet, or for the change read from the steepest fall up, and ask again
// to turn it round or to have the map's order back.

import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TopicMapTable from '../../src/components/TopicMapTable.vue';

const row = (id: number, label: string, delta: number) => ({
  id,
  label,
  articles: 7,
  carriers: 1,
  share: 0.5,
  delta,
  direction: (delta < 0 ? 'down' : 'up') as 'down' | 'up',
  years: [
    { year: 2025, articles: 2 },
    { year: 2026, articles: 5 },
  ],
  outlets: [{ handle: 'arretsurimages.net', articles: 7 }],
  othersArticles: 0,
});

// Given in the map's order, which is neither alphabetical nor by change.
const rows = [row(1, 'police', 4), row(2, 'climat', -9), row(3, 'justice', 1)];

const table = () =>
  mount(TopicMapTable, {
    props: { figureId: 'carte', caption: 'Les mots-clefs', years: [2025, 2026], rows },
  });

const words = (page: ReturnType<typeof table>) =>
  page.findAll('[data-test="subject-name"]').map((cell) => cell.text().trim());

describe('ordering the table of keywords', () => {
  it('opens in the order the map gave', () => {
    expect(words(table())).toEqual(['police', 'climat', 'justice']);
  });

  it('reads alphabetically when the keyword heading is pressed', async () => {
    const page = table();
    await page.get('[data-test="sort-subject"]').trigger('click');

    expect(words(page)).toEqual(['climat', 'justice', 'police']);
    expect(page.get('[data-test="sort-subject"]').element.closest('th')?.getAttribute('aria-sort'))
      .toBe('ascending');
  });

  it('turns it round when pressed again, then gives the map’s order back', async () => {
    const page = table();
    const heading = page.get('[data-test="sort-subject"]');

    await heading.trigger('click');
    await heading.trigger('click');
    expect(words(page)).toEqual(['police', 'justice', 'climat']);

    await heading.trigger('click');
    expect(words(page)).toEqual(['police', 'climat', 'justice']);
    expect(heading.element.closest('th')?.getAttribute('aria-sort')).toBe('none');
  });

  it('reads the change from the steepest fall up', async () => {
    const page = table();
    await page.get('[data-test="sort-move"]').trigger('click');

    expect(words(page)).toEqual(['climat', 'justice', 'police']);
  });

  it('and from the steepest rise down', async () => {
    const page = table();
    await page.get('[data-test="sort-move"]').trigger('click');
    await page.get('[data-test="sort-move"]').trigger('click');

    expect(words(page)).toEqual(['police', 'justice', 'climat']);
  });

  it('names what each heading will do, for a reader who cannot see the arrow', async () => {
    const page = table();
    const heading = page.get('[data-test="sort-move"]');

    expect(heading.attributes('aria-label')).toMatch(/Trier par/);
    await heading.trigger('click');
    expect(heading.attributes('aria-label')).toMatch(/l’autre sens/);
  });
});
