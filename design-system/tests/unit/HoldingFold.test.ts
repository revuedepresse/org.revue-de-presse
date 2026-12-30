// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TopicMapTable from '../../src/components/TopicMapTable.vue';

const row = {
  id: 1,
  label: 'pompiers',
  entities: ['pompiers'],
  articles: 3,
  direction: 'flat',
  years: [{ year: 2026, articles: 3 }],
  outlets: [{ handle: 'lexpress.fr', articles: 3 }],
  othersArticles: 0,
};

const holders = [
  {
    id: 'alain-weill',
    label: 'Alain Weill',
    kind: 'person' as const,
    holds: [{ what: 'lexpress.fr' }],
    source: 'https://example.org/source',
    asOf: '2026-01-01',
    recorded: '2026-01-01',
    wikipedia: 'https://fr.wikipedia.org/wiki/Alain_Weill',
  },
];

const table = () =>
  mount(TopicMapTable, {
    props: {
      rows: [row],
      holders,
      ties: [{ handle: 'lexpress.fr', to: 1 }],
      years: [2025, 2026],
      figureId: 'carte',
      locale: 'fr-FR',
    },
    global: { stubs: { Icon: true, TopicPublicationsCell: true } },
  });

// Four columns of shareholders push the keywords off the screen on arrival.
// It is reference, read on purpose and rarely, so it waits to be asked for
// rather than taking the page before anything has been read.
describe('who holds what, kept out of the way until it is asked for', () => {
  it('does not show the table before anyone asks', () => {
    const page = table();
    const held = page.find('[data-test="holding-table"]');
    expect(held.exists()).toBe(true);

    const fold = page.find('[data-test="holding-fold"]');
    expect(fold.exists()).toBe(true);
    // Hidden by the attribute that still lets find-in-page reach it, so the
    // page's own search answers for words only this table carries.
    expect(fold.attributes('hidden')).toBe('until-found');
  });

  it('is opened by the control that names it, and says so', () => {
    const page = table();
    const press = page.find('[data-test="holding-toggle"]');
    expect(press.exists()).toBe(true);
    expect(press.attributes('aria-expanded')).toBe('false');
    expect(press.attributes('aria-controls')).toBe(
      page.find('[data-test="holding-fold"]').attributes('id'),
    );
  });

  it('keeps the heading a heading, so it can still be navigated to', () => {
    const page = table();
    // The control sits inside the heading rather than replacing it: a
    // summary would be exposed as a button and drop the heading with it.
    const heading = page.find('h3');
    expect(heading.exists()).toBe(true);
    expect(heading.find('[data-test="holding-toggle"]').exists()).toBe(true);
  });
});

describe('the shareholders table, dressed as the rest of the site', () => {
  it('draws its links and its buttons with the shared styles', () => {
    const page = table();
    const link = page.find('[data-test="holder-row"] a');
    expect(link.exists()).toBe(true);
    expect(link.classes()).toContain('rdp-link');

    const press = page.find('[data-test="holder-row"] button');
    expect(press.exists()).toBe(true);
    expect(press.classes()).toContain('rdp-button');
  });
});
