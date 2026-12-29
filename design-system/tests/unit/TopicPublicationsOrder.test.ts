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

// Every outcome is stated: a list, an empty year, a failed request.
describe('the publications under a keyword, when there are none to show', () => {
  it('says the year holds none, rather than leaving the panel blank', () => {
    const page = mount(TopicPublicationsList, {
      props: { cards: [], words: ['loup'], year: 2026, attributed: 44, asked: true },
    });
    const said = page.find('[data-test="publications-empty"]');
    expect(said.exists(), 'nothing at all is said when the year holds no publication').toBe(true);
    expect(said.text()).toContain('2026');
  });

  it('says the list could not be fetched, and offers to ask again', () => {
    const page = mount(TopicPublicationsList, {
      props: { cards: [], words: ['loup'], failed: true, asked: true },
    });
    expect(page.find('[data-test="publications-failed"]').exists()).toBe(true);
    const again = page.find('[data-test="publications-again"]');
    expect(again.exists(), 'a failed list cannot be asked for again').toBe(true);
  });

  it('asks again when the reader presses, rather than sitting there', async () => {
    const page = mount(TopicPublicationsList, {
      props: { cards: [], words: ['loup'], failed: true, asked: true },
    });
    await page.find('[data-test="publications-again"]').trigger('click');
    expect(page.emitted('again')).toHaveLength(1);
  });

  it('never confuses a failure with a year that holds nothing', () => {
    const empty = mount(TopicPublicationsList, {
      props: { cards: [], words: ['loup'], year: 2026, asked: true },
    });
    expect(empty.find('[data-test="publications-failed"]').exists()).toBe(false);
    const failed = mount(TopicPublicationsList, {
      props: { cards: [], words: ['loup'], failed: true, asked: true },
    });
    expect(failed.find('[data-test="publications-empty"]').exists()).toBe(false);
  });
});

describe('the two counts a keyword carries', () => {
  it('states what it lists against what the keyword holds, rather than only one', () => {
    const page = mount(TopicPublicationsList, {
      props: { cards, words: ['loup'], attributed: 44 },
    });
    const tally = page.find('[data-test="publications-tally"]').text();
    expect(tally, 'the panel says 1 where the circle says 44, with nothing to join them').toContain(
      '44',
    );
    expect(tally).toContain('1');
  });

  it('says it plainly when every publication it holds says the keyword', () => {
    const page = mount(TopicPublicationsList, {
      props: { cards: [cards[1]!], words: ['loup'], attributed: 1 },
    });
    expect(page.find('[data-test="publications-tally"]').text()).not.toContain('sur');
  });
});

describe('the publications under a keyword, before anything is asked for', () => {
  it('says nothing about a keyword merely pointed at', () => {
    // Pointing asks for nothing, so there is nothing to answer.
    const page = mount(TopicPublicationsList, { props: { cards: [], words: ['loup'], year: 2026 } });
    expect(page.find('[data-test="publications-empty"]').exists()).toBe(false);
    expect(page.text().trim()).toBe('');
  });
});

describe('the publications under a holder', () => {
  const byHand = (id: string, handle: string) => ({
    id,
    authorName: handle,
    authorHandle: handle,
    body: 'un article',
    publishedAt: new Date('2026-05-05T10:00:00'),
    metrics: { replies: 0, reposts: 0, likes: 0 },
  });

  const mixed = [byHand('1', 'lemonde.fr'), byHand('2', 'afp.com'), byHand('3', 'telerama.fr')];

  it('keeps what any of the titles it holds published', () => {
    const page = mount(TopicPublicationsList, {
      props: { cards: mixed, presses: ['lemonde.fr', 'telerama.fr'] },
    });

    const read = page.findAll('[data-test="publications"] li');

    expect(read).toHaveLength(2);
    expect(page.text()).not.toContain('afp.com');
  });

  it('counts the titles it kept, not the ones it was handed', () => {
    const page = mount(TopicPublicationsList, {
      props: { cards: mixed, presses: ['lemonde.fr'] },
    });

    expect(page.find('[data-test="publications-tally"]').text()).toContain('1');
  });
});

describe('what the tally says of a holder’s publications', () => {
  const byHand = (id: string, handle: string) => ({
    id,
    authorName: handle,
    authorHandle: handle,
    body: 'un article',
    publishedAt: new Date('2026-05-05T10:00:00'),
    metrics: { replies: 0, reposts: 0, likes: 0 },
  });

  const mixed = [byHand('1', 'lemonde.fr'), byHand('2', 'afp.com')];

  it('says the publications come from the titles the holder holds', () => {
    const page = mount(TopicPublicationsList, {
      props: { cards: mixed, presses: ['lemonde.fr'], holder: 'Bernard Arnault' },
    });

    const said = page.find('[data-test="publications-tally"]').text();

    expect(said).toContain('Bernard Arnault');
    expect(said).toMatch(/détenus|détient/i);
  });

  it('never claims they say the holder’s name, which they do not', () => {
    // The publications were gathered by who holds the title, not by a word
    // they contain: "1 publication contains « Bernard Arnault »" is false.
    const page = mount(TopicPublicationsList, {
      props: { cards: mixed, presses: ['lemonde.fr'], holder: 'Bernard Arnault' },
    });

    expect(page.find('[data-test="publications-tally"]').text()).not.toContain('contiennent');
  });
});
