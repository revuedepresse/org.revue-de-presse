// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import BlueskyPostCard from '../../src/components/BlueskyPostCard.vue';

const post = (body: string) => ({
  id: 'x',
  authorName: 'Mediapart',
  authorHandle: 'mediapart.fr',
  body,
  publishedAt: new Date('2025-04-29T14:47:00'),
  metrics: { replies: 0, reposts: 164, likes: 219 },
});

describe('a card says only what it knows of when a post was written', () => {
  const written = (extra: Record<string, unknown>) => ({
    id: 'x',
    authorName: 'Lemediatv',
    authorHandle: 'lemediatv.bsky.social',
    body: 'Les vérités d’un flic de gauche',
    publishedAt: new Date('2025-12-29T00:00:00'),
    metrics: { replies: 0, reposts: 57, likes: 97 },
    ...extra,
  });

  it('leaves the hour out when only the day is known', () => {
    const page = mount(BlueskyPostCard, { props: { post: written({ dayOnly: true }) } });
    const stamp = page.find('.rdp-bsky-post__timestamp').text();
    expect(stamp).toContain('29 décembre 2025');
    expect(stamp).not.toContain('00:00');
    expect(stamp).not.toContain('·');
  });

  it('states the hour when the post carries one', async () => {
    const page = mount(BlueskyPostCard, { props: { post: written({}) } });
    await page.vm.$nextTick();
    expect(page.find('.rdp-bsky-post__timestamp').text()).toContain('00:00');
  });
});

describe('a reproduced post body keeps the author’s spacing', () => {
  it('keeps the space between a word and the handle that follows it', () => {
    const page = mount(BlueskyPostCard, {
      props: { post: post('Révélations de @mathildegoanec.bsky.social, @davidperrotin.bsky.social et @anttonrouget.bsky.social') },
    });
    const read = page.find('.rdp-bsky-post__body').text().replace(/\s+/g, ' ');
    expect(read).toContain('de @mathildegoanec.bsky.social');
    expect(read).toContain('social, @davidperrotin.bsky.social');
    expect(read).toContain('et @anttonrouget.bsky.social');
  });

  it.each([
    ['humanite.fr/politique/une-enquete', 'https://humanite.fr/politique/une-enquete'],
    ['http.example/a', 'https://http.example/a'],
    ['https://humanite.fr/a', 'https://humanite.fr/a'],
    ['http://humanite.fr/a', 'http://humanite.fr/a'],
  ])('sends the address %s to its own site', (written, href) => {
    const page = mount(BlueskyPostCard, { props: { post: post(`Lire ${written}`) } });

    expect(page.find('.rdp-bsky-post__body a').attributes('href')).toBe(href);
  });

  it('makes a bare address in the text a link one can follow', () => {
    const page = mount(BlueskyPostCard, {
      props: {
        post: post(
          'Lire l’article : reporterre.net/Ce-sont-nos-dividendes-cette-usine-de-laine',
        ),
      },
    });
    const link = page.find('.rdp-bsky-post__body a');
    expect(link.exists()).toBe(true);
    expect(link.attributes('href')).toBe(
      'https://reporterre.net/Ce-sont-nos-dividendes-cette-usine-de-laine',
    );
  });

  it('keeps the space before a link, too', () => {
    const page = mount(BlueskyPostCard, {
      props: { post: post('À lire ici https://example.org/papier et nulle part ailleurs') },
    });
    const read = page.find('.rdp-bsky-post__body').text().replace(/\s+/g, ' ');
    expect(read).toContain('ici example.org/papier');
  });
});
