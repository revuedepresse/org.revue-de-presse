// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { mount } from '@vue/test-utils';
import type { BlueskyPost } from '../../src/types';
import BlueskyPostCard from '../../src/components/BlueskyPostCard.vue';

const post: BlueskyPost = {
  id: 'p1',
  authorName: 'Mediapart',
  authorHandle: 'mediapart.fr',
  body: 'Un texte',
  publishedAt: new Date('2026-12-30T23:16:00.000Z'),
  metrics: { replies: 0, reposts: 1, likes: 2 },
  illustrations: [
    { src: 'https://cdn.bsky.app/a', full: 'https://cdn.bsky.app/a', alt: '' },
    { src: 'https://cdn.bsky.app/b', full: 'https://cdn.bsky.app/b', alt: '' },
  ],
};
const render = (props: { post: BlueskyPost; locale?: 'fr-FR' | 'en-US'; leading?: boolean }) =>
  renderToString(createSSRApp({ render: () => h(BlueskyPostCard, props) }));

describe('a post card before the browser takes over', () => {
  it('writes the hour of the edition, whatever the server\'s own zone', async () => {
    expect(await render({ post, locale: 'fr-FR' })).toContain('00:16 · jeudi 31 décembre 2026');
    expect(await render({ post, locale: 'en-US' })).toContain('18:16 · Wednesday, December 30, 2026');
  });

  it('then writes the reader\'s own', async () => {
    const card = mount(BlueskyPostCard, { props: { post, locale: 'fr-FR' } });
    await card.vm.$nextTick();
    const own = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

    expect(card.find('time').text()).toContain(own.format(post.publishedAt));
  });

  it('names the stated day of a post known by its day alone', async () => {
    const known = { ...post, publishedAt: new Date(2026, 0, 4), dayOnly: true };

    expect(await render({ post: known, locale: 'en-US' })).toContain('Sunday, January 4, 2026');
  });

  it('asks at once for the first picture of the first post, and holds the others', async () => {
    const first = await render({ post, leading: true });
    const next = await render({ post });

    expect(first.match(/fetchpriority="high"/g)).toHaveLength(1);
    expect(first).not.toContain('loading="lazy"');
    expect(next).not.toContain('fetchpriority');
    expect(next.match(/loading="lazy"/g)).toHaveLength(2);
  });

  it('states a size for a picture whose own is unknown', async () => {
    expect(await render({ post })).toContain('width="1000" height="524"');
  });

  it('offers smaller copies, and falls back to the picture itself when one fails', async () => {
    const [picture] = post.illustrations ?? [];
    const srcset = '/small?w=400 400w, https://cdn.bsky.app/a 1000w';
    const illustrations = picture ? [{ ...picture, srcset }] : [];
    const card = mount(BlueskyPostCard, { props: { post: { ...post, illustrations } } });
    const shown = card.find('[data-test="illustrations"] img');
    expect(shown.attributes('srcset')).toBe(srcset);

    await shown.trigger('error');

    expect(shown.attributes('srcset')).toBeUndefined();
    expect(shown.attributes('src')).toBe('https://cdn.bsky.app/a');
  });
});
