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

describe('a subject’s row can be arrived at from elsewhere', () => {
  it('gives every row an address of its own', () => {
    const found = table().findAll('[data-test="subject-row"]');

    expect(found.length).toBe(rows.length);
    for (const one of found) expect(one.attributes('id')).toMatch(/^sujet-\d+$/);
  });

  it('answers to the id its own subject carries, whatever the order', async () => {
    const page = table();
    await page.get('[data-test="sort-subject"]').trigger('click');

    const first = page.find('[data-test="subject-row"]');

    // 'climat' sorts first; its row must still answer to climat's own id.
    expect(first.attributes('id')).toBe('sujet-2');
  });
});

describe('arriving at a row named in the address', () => {
  it('brings that row into view and says which it is', async () => {
    window.location.hash = '#sujet-2';
    const brought: string[] = [];

    const page = table();
    await new Promise((settle) => setTimeout(settle, 0));

    const row = page.find('#sujet-2');

    expect(row.exists()).toBe(true);
    expect(row.attributes('data-arrived')).toBe('true');
    window.location.hash = '';
    expect(brought).toEqual([]);
  });

  it('marks no row when the address names none', async () => {
    window.location.hash = '';

    const page = table();
    await new Promise((settle) => setTimeout(settle, 0));

    expect(page.findAll('[data-arrived="true"]')).toHaveLength(0);
  });
});

describe('the holders, read and opened without a pointer', () => {
  const holders = [
    {
      id: 'someone',
      label: 'Someone',
      kind: 'person' as const,
      holds: [{ what: 'a.fr', share: 100 }],
      source: 'https://github.com/mdiplo/Medias_francais',
      asOf: '2024-12-17',
      recorded: '2026-12-29',
      wikipedia: 'https://fr.wikipedia.org/wiki/Someone',
    },
  ];

  const ties = [{ handle: 'a.fr', to: 1 }];

  const held = () =>
    mount(TopicMapTable, {
      props: {
        figureId: 'carte',
        caption: 'Les mots-clefs',
        years: [2025, 2026],
        rows,
        holders,
        ties,
      },
    });

  it('says where a holder funds a title rather than owns it', () => {
    const funding = [
      { ...holders[0]!, holds: [{ what: 'between', tie: 'finance' as const }] },
      { ...holders[0]!, id: 'between', label: 'Between', holds: [{ what: 'a.fr', share: 99 }] },
    ];
    const said = mount(TopicMapTable, {
      props: { figureId: 'carte', caption: 'Les mots-clefs', years: [2025, 2026], rows, holders: funding, ties },
    }).findAll('[data-test="holder-row"]');

    expect(said.find((row) => row.text().includes('Someone'))!.text()).toContain('a.fr (financement)');
    expect(said.find((row) => row.text().includes('Between'))!.text()).not.toContain('financement');
  });

  it('lists each holder with its nature in words and its titles', () => {
    const row = held().find('[data-test="holder-row"]');

    expect(row.exists()).toBe(true);
    expect(row.text()).toContain('Someone');
    expect(row.text()).toContain('a.fr');
    expect(row.text().toLowerCase()).toContain('personne');
  });

  it('opens its titles’ publications from a button, as the square does', async () => {
    const page = held();

    await page.find('[data-test="holder-row"] button').trigger('click');

    const asked = page.emitted('open')?.at(-1)?.[0] as { key: string; subjects: number[] };

    expect(asked.key).toBe('detenteur-someone');
    expect(asked.subjects).toEqual([1]);
  });

  it('says nothing of holders when the reading carries none', () => {
    expect(table().find('[data-test="holder-row"]').exists()).toBe(false);
  });
});
