// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TopicPublicationsList from '../../src/components/TopicPublicationsList.vue';

const post = (id: string, body: string) => ({
  id,
  authorName: 'A',
  authorHandle: 'a.fr',
  body,
  publishedAt: new Date('2026-05-05T10:00:00'),
  metrics: { replies: 0, reposts: 0, likes: 0 },
});

const cards = [post('1', 'du porc en Bretagne'), post('2', 'le loup est revenu')];

describe('the publications under a keyword', () => {
  it('keeps only those that say the keyword', () => {
    const page = mount(TopicPublicationsList, { props: { cards, words: ['loup'] } });
    const read = page.findAll('[data-test="publications"] li');
    expect(read).toHaveLength(1);
    expect(read[0]?.text()).toContain('loup');
  });

  it('counts what it shows, not what it was handed', () => {
    const page = mount(TopicPublicationsList, { props: { cards, words: ['loup'] } });
    expect(page.find('[data-test="publications-tally"]').text()).toContain('1');
  });

  it('says so when no publication says the keyword', () => {
    const page = mount(TopicPublicationsList, { props: { cards, words: ['vendanges'] } });
    expect(page.findAll('[data-test="publications"] li')).toHaveLength(0);
    expect(page.find('[data-test="publications-none"]').exists()).toBe(true);
  });

  it('reads every publication when no keyword is given', () => {
    const page = mount(TopicPublicationsList, { props: { cards } });
    expect(page.findAll('[data-test="publications"] li')).toHaveLength(2);
  });
});
