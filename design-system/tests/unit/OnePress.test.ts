// @vitest-environment happy-dom
// An edition that reads a single list shows one press, not one beside an
// empty second. The column is centred and holds the same three quotes.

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

const onePress = () =>
  mount(TwoPresses, { props: { ...alone, locale: 'en-US' as const, reading: 'chronologie' } });

describe('a review of one press', () => {
  it('shows one column, not two', () => {
    const page = onePress();

    expect(page.findAll('.rdp-presses__side')).toHaveLength(1);
  });

  it('centres that column rather than leaving the other half empty', () => {
    const page = onePress();
    const columns = page.find('.rdp-presses__columns');

    expect(columns.classes()).toContain('rdp-presses__columns--alone');
  });

  it('still carries the three quotes of the period', () => {
    const page = onePress();

    expect(page.findAll('.rdp-presses__articles > li')).toHaveLength(3);
  });
});
