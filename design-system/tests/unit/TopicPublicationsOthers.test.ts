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

// A subject is a cluster, not a search: an article joins it by what it is
// about and may never say the word. The panel lists the ones that say it,
// and the count above the cell counts the whole cluster — so pressing 3 and
// reading 1 is the panel keeping a promise the number made.
const cards = [
  post('1', 'le loup est revenu'),
  post('2', 'la prédation du troupeau inquiète les bergers'),
  post('3', 'le pastoralisme en montagne'),
];

const open = () => mount(TopicPublicationsList, { props: { cards, words: ['loup'] } });

describe('the publications a subject holds without saying its word', () => {
  it('offers to list them, saying how many there are', () => {
    const page = open();
    const control = page.find('[data-test="show-others"]');

    expect(control.exists()).toBe(true);
    expect(control.text()).toContain('2');
  });

  it('lists them only once asked', async () => {
    const page = open();

    expect(page.find('[data-test="publications-others"]').exists()).toBe(false);

    await page.find('[data-test="show-others"]').trigger('click');
    const rest = page.findAll('[data-test="publications-others"] li');

    expect(rest).toHaveLength(2);
    expect(rest.map((item) => item.text()).join(' ')).toContain('pastoralisme');
  });

  it('says plainly that these do not say the word', async () => {
    const page = open();
    await page.find('[data-test="show-others"]').trigger('click');

    const said = page.find('[data-test="publications-others"]').text();
    expect(said).toMatch(/ne (disent|contiennent) pas/i);
    expect(said).toContain('loup');
  });

  it('offers nothing where every publication says the word', () => {
    const page = mount(TopicPublicationsList, {
      props: { cards: [post('1', 'le loup est revenu')], words: ['loup'] },
    });

    expect(page.find('[data-test="show-others"]').exists()).toBe(false);
  });

  it('offers nothing where a press opened the list, which is a different question', () => {
    const page = mount(TopicPublicationsList, {
      props: { cards, words: ['loup'], press: 'a.fr' },
    });

    expect(page.find('[data-test="show-others"]').exists()).toBe(false);
  });
});
