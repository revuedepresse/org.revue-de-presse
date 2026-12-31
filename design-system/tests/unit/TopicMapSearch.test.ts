// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TopicMapTable from '../../src/components/TopicMapTable.vue';

const row = (id: number, label: string, articles: number) => ({
  id,
  label,
  articles,
  carriers: 2,
  share: 0.1,
  delta: 0,
  direction: 'steady' as const,
  years: [
    { year: 2025, articles: Math.floor(articles / 2) },
    { year: 2026, articles: Math.ceil(articles / 2) },
  ],
  outlets: [],
});

const props = {
  caption: 'Les mots-clefs',
  years: [2025, 2026],
  rows: [row(1, 'climat', 40), row(2, 'éducation', 22), row(3, 'santé publique', 11)],
};

describe('a reader looks a keyword up instead of scrolling for it', () => {
  it('keeps the rows whose keyword is being typed', async () => {
    const page = mount(TopicMapTable, { props });
    const field = page.find('[data-test="subject-search"]');
    expect(field.exists(), 'the table offers a search field').toBe(true);

    await field.setValue('cli');
    const kept = page.findAll('[data-test="subject-row"] [data-test="subject-name"]');
    expect(kept.map((name) => name.text())).toEqual(['climat']);
  });

  it('ignores accents and case, as the rest of the review does', async () => {
    const page = mount(TopicMapTable, { props });
    await page.find('[data-test="subject-search"]').setValue('EDUCATION');
    const kept = page.findAll('[data-test="subject-row"] [data-test="subject-name"]');
    expect(kept.map((name) => name.text())).toEqual(['éducation']);
  });

  it('says so when nothing is named, rather than showing an empty table', async () => {
    const page = mount(TopicMapTable, { props });
    await page.find('[data-test="subject-search"]').setValue('zzz');
    expect(page.findAll('[data-test="subject-row"]').length).toBe(0);
    expect(page.find('[data-test="search-empty"]').text()).toContain('zzz');
  });

  it('puts every row back when the field is emptied', async () => {
    const page = mount(TopicMapTable, { props });
    const field = page.find('[data-test="subject-search"]');
    await field.setValue('cli');
    await field.setValue('');
    expect(page.findAll('[data-test="subject-row"]').length).toBe(3);
  });
});

describe('a table that is being refetched says so without jumping', () => {
  it('marks itself busy while the next answer is fetched, and keeps its rows', async () => {
    const page = mount(TopicMapTable, { props: { ...props, reloading: true } });
    expect(page.find('.rdp-topic-map__scroller').attributes('aria-busy')).toBe('true');
    // The rows it already has stay put, so nothing below moves while it waits.
    expect(page.findAll('[data-test="subject-row"]').length).toBe(3);
    // What it says above them waits for a wait worth saying: see
    // TableRedrawQuiet.
    expect(page.find('[data-test="table-loading"]').exists()).toBe(false);
  });

  it('says nothing and marks nothing when it is not waiting', () => {
    const page = mount(TopicMapTable, { props });
    expect(page.find('[data-test="table-loading"]').exists()).toBe(false);
    expect(page.find('.rdp-topic-map__scroller').attributes('aria-busy')).toBe('false');
  });
});

describe('an empty panel says whose it is', () => {
  it('names the title when a title was pressed, not an empty word', async () => {
    const TopicPublicationsList = (
      await import('../../src/components/TopicPublicationsList.vue')
    ).default;
    const page = mount(TopicPublicationsList, {
      props: {
        cards: [
          { id: '1', handle: 'autre.fr', body: 'rien à voir', at: '2026-01-01', url: 'https://x' },
        ],
        press: 'huffingtonpost.fr',
        said: '',
      },
    });
    const none = page.find('[data-test="publications-none"]').text();
    expect(none).toContain('huffingtonpost.fr');
    expect(none).not.toContain('« »');
  });
});

describe('a search that names nothing leaves nothing behind', () => {
  it('takes the table away, headings and all', async () => {
    const page = mount(TopicMapTable, { props });
    await page.find('[data-test="subject-search"]').setValue('zzz');
    expect(page.find('table').exists()).toBe(false);
    expect(page.find('[data-test="search-empty"]').exists()).toBe(true);
  });

  it('puts it back when the search names something again', async () => {
    const page = mount(TopicMapTable, { props });
    const field = page.find('[data-test="subject-search"]');
    await field.setValue('zzz');
    await field.setValue('cli');
    expect(page.find('table').exists()).toBe(true);
  });
});

describe('a list change does not drop the page from under the reader', () => {
  it('holds the height the table had while the next list is fetched', async () => {
    const page = mount(TopicMapTable, { props, attachTo: document.body });
    const scroller = page.find('.rdp-topic-map__scroller').element as HTMLElement;
    Object.defineProperty(scroller, 'offsetHeight', { value: 420, configurable: true });

    await page.setProps({ reloading: true });
    expect(scroller.style.minBlockSize).toBe('420px');

    await page.setProps({ reloading: false });
    await page.vm.$nextTick();
    expect(scroller.style.minBlockSize).toBe('');
  });
});
