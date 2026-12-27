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

describe('the publications under a subject', () => {
  it('reads the ones that say the subject first', () => {
    const page = mount(TopicPublicationsList, { props: { cards, words: ['loup'] } });
    const read = page.findAll('[data-test="publications"] li');
    expect(read[0]?.text()).toContain('loup');
  });

  it('sets the rest apart, under a line that says what they are', () => {
    const page = mount(TopicPublicationsList, { props: { cards, words: ['loup'] } });
    expect(page.find('[data-test="publications-others"]').exists()).toBe(true);
    expect(page.find('[data-test="publications-others"]').text()).toContain('loup');
    expect(page.findAll('[data-test="publications"] li')).toHaveLength(1);
    expect(page.findAll('[data-test="publications-rest"] li')).toHaveLength(1);
  });

  it('keeps one plain list when no word is given', () => {
    const page = mount(TopicPublicationsList, { props: { cards } });
    expect(page.findAll('[data-test="publications"] li')).toHaveLength(2);
    expect(page.find('[data-test="publications-others"]').exists()).toBe(false);
  });

  it('keeps one plain list when every publication says the word', () => {
    const page = mount(TopicPublicationsList, {
      props: { cards: [post('2', 'le loup'), post('3', 'des loups')], words: ['loup'] },
    });
    expect(page.findAll('[data-test="publications"] li')).toHaveLength(2);
    expect(page.find('[data-test="publications-others"]').exists()).toBe(false);
  });
});
