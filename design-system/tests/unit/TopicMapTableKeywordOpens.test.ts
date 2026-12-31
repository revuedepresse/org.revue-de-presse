// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TopicMapTable from '../../src/components/TopicMapTable.vue';

const card = {
  id: '1',
  authorName: 'Arrêt sur images',
  authorHandle: 'arretsurimages.net',
  body: 'Une enquête sur la justice',
  publishedAt: new Date('2026-03-04T07:46:12'),
  metrics: { replies: 0, reposts: 0, likes: 0 },
};

const row = (
  id: number,
  label: string,
  articles: number,
  years: { year: number; articles: number }[],
) => ({
  id,
  label,
  articles,
  direction: 'up' as const,
  delta: 2,
  share: 0.5,
  years,
  outlets: [],
  othersArticles: 0,
});

const rows = [
  row(1, 'justice', 7, [
    { year: 2025, articles: 2 },
    { year: 2026, articles: 5 },
  ]),
];

const table = (props: Record<string, unknown> = {}) =>
  mount(TopicMapTable, {
    props: {
      figureId: 'carte',
      caption: 'Les mots-clefs',
      years: [2025, 2026],
      rows,
      locale: 'fr-FR' as const,
      ...props,
    },
  });

describe('the keyword itself opens its row', () => {
  it('is a button where both years are read, wearing the counter’s state', () => {
    const page = table();
    const keyword = page.get('button[data-test="subject-name"]');
    expect(keyword.text()).toBe('justice');
    expect(keyword.attributes('aria-expanded')).toBe('false');
    expect(keyword.attributes('aria-controls')).toBe('carte-sujet-1-total');
  });

  it('asks for exactly what the total counter asks, where both years are read', async () => {
    const byKeyword = table();
    await byKeyword.get('button[data-test="subject-name"]').trigger('click');

    const byCounter = table();
    const counters = byCounter.findAll('[data-test="open-publications"]');
    await counters[counters.length - 1]!.trigger('click');

    expect(byKeyword.emitted('open')).toEqual(byCounter.emitted('open'));
    expect(byKeyword.emitted('open')?.[0]).toEqual([
      { key: 'sujet-1', subjects: [1], cell: 'total' },
    ]);
  });

  it('asks for exactly what the year’s counter asks, where one year is read', async () => {
    const byKeyword = table({ only: 2026 });
    await byKeyword.get('button[data-test="subject-name"]').trigger('click');

    const byCounter = table({ only: 2026 });
    await byCounter.get('[data-test="open-publications"]').trigger('click');

    expect(byKeyword.emitted('open')).toEqual(byCounter.emitted('open'));
    expect(byKeyword.emitted('open')?.[0]).toEqual([
      { key: 'sujet-1', subjects: [1], cell: '2026' },
    ]);
  });

  it('opens the row’s publications like the counter does, and closes on a second press', async () => {
    const page = table({ publications: { key: 'sujet-1', posts: [card] } });
    const keyword = page.get('button[data-test="subject-name"]');

    await keyword.trigger('click');
    expect(page.find('.rdp-topic-map__publications-row').exists()).toBe(true);
    expect(page.get('button[data-test="subject-name"]').attributes('aria-expanded')).toBe('true');

    await keyword.trigger('click');
    expect(page.find('.rdp-topic-map__publications-row').exists()).toBe(false);
  });

  it('stays plain text where what it stands for counts nothing, as that counter does', () => {
    const page = table({
      only: 2026,
      rows: [
        row(1, 'justice', 7, [
          { year: 2025, articles: 7 },
          { year: 2026, articles: 0 },
        ]),
      ],
    });

    expect(page.find('button[data-test="subject-name"]').exists()).toBe(false);
    expect(page.find('span[data-test="subject-name"]').exists()).toBe(true);
    expect(page.find('[data-test="open-publications"]').exists()).toBe(false);
  });
});
