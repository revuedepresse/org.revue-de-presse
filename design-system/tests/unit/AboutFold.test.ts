// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TwoPresses from '../../src/components/TwoPresses.vue';

const quote = (handle: string, body: string) => ({
  handle,
  quote: body,
  href: `https://bsky.app/profile/${handle}/post/3xyz`,
  day: '2026-01-02',
  reposts: 10,
  likes: 40,
  card: {
    id: `${handle}-2026-01-02`,
    authorName: handle.replace(/\..*$/, ''),
    authorHandle: handle,
    authorAvatarUrl: `https://cdn.bsky.app/img/avatar/plain/${handle}/x@jpeg`,
    body,
    publishedAt: new Date('2026-01-02T09:00:00'),
    metrics: { replies: 0, reposts: 10, likes: 40 },
    publicationUrl: '/2026-01-02/news-of-friday-2-january-2026',
  },
});

const alone = {
  heading: 'The press, week after week',
  note: '29 December 2025 – 21 December 2026.',
  views: [
    {
      grain: 'week' as const,
      label: 'Week',
      periods: [
        {
          index: 1,
          label: 'week of 29 December 2025',
          height: 100,
          title: 'week of 29 December 2025 — 6,490 relays',
          sides: [
            {
              label: 'US media',
              tally: '6,490 relays',
              width: 100,
              articles: [
                quote('nytimes.com', 'One'),
                quote('npr.org', 'Two'),
                quote('apnews.com', 'Three'),
              ],
            },
          ],
          verdict: '6,490 relays',
        },
      ],
    },
  ],
};

const review = () =>
  mount(TwoPresses, {
    props: { ...alone, locale: 'en-US' as const, reading: 'chronologie' },
  });

// Three paragraphs of method sit under every tab, between the reader and
// whatever they came back to. They are worth reading once and not on every
// visit, so the page offers them rather than spending the fold on them.
describe('the note on method, offered rather than imposed', () => {
  it('is closed when the page opens', () => {
    const page = review();
    const note = page.find('[data-test="about-fold"]');
    expect(note.exists()).toBe(true);
    // Still reachable by the browser's own find, which is the one way a
    // reader looks for a word without knowing which block holds it.
    expect(note.attributes('hidden')).toBe('until-found');
  });

  it('is opened by a control inside the heading, not in place of it', () => {
    const page = review();
    const heading = page.find('#revue-a-propos');
    expect(heading.exists()).toBe(true);

    const press = heading.find('[data-test="about-toggle"]');
    expect(press.exists()).toBe(true);
    expect(press.attributes('aria-expanded')).toBe('false');
    expect(press.attributes('aria-controls')).toBe(
      page.find('[data-test="about-fold"]').attributes('id'),
    );
  });

  it('opens on being pressed, and says that it is open', async () => {
    const page = review();
    await page.find('[data-test="about-toggle"]').trigger('click');

    expect(page.find('[data-test="about-fold"]').attributes('hidden')).toBeUndefined();
    expect(page.find('[data-test="about-toggle"]').attributes('aria-expanded')).toBe('true');
  });
});
