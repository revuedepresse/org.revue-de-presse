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

const row = (id: number, label: string) => ({
  id,
  label,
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
});

const open = async (props: Record<string, unknown>) => {
  const page = mount(TopicMapTable, {
    props: {
      figureId: 'carte',
      caption: 'Les mots-clefs',
      years: [2025, 2026],
      publications: { key: 'sujet-1', posts: [card] },
      locale: 'fr-FR' as const,
      ...props,
    },
  });
  await page.get('[data-test="open-carried"]').trigger('click');
  return page;
};

describe('a reading under another list', () => {
  it('keeps the keyword open when the new list still carries it', async () => {
    const page = await open({ rows: [row(1, 'justice')] });
    expect(page.find('[data-test="publications"]').exists()).toBe(true);

    // The same keyword, counted against another list of titles: the shell
    // asks again for it, so the row that is open stays open.
    await page.setProps({ rows: [row(1, 'justice')] });

    expect(page.find('.rdp-topic-map__publications-row').exists()).toBe(true);
  });

  it('closes a keyword the new list does not carry', async () => {
    const page = await open({ rows: [row(1, 'justice')] });
    await page.setProps({ rows: [row(2, 'climat')] });

    expect(page.find('.rdp-topic-map__publications-row').exists()).toBe(false);
  });
});
