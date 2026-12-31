// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import BlueskyPostCard from '../../src/components/BlueskyPostCard.vue';
import { stylesFor } from './_styles';

const post = (authorAvatarUrl?: string) => ({
  id: '1',
  authorName: 'Arrêt sur images',
  authorHandle: 'arretsurimages.net',
  authorAvatarUrl,
  body: 'une enquête sur la justice',
  publishedAt: new Date('2026-03-04T07:46:12'),
  metrics: { replies: 0, reposts: 0, likes: 0 },
});

const card = (authorAvatarUrl?: string) =>
  mount(BlueskyPostCard, { props: { post: post(authorAvatarUrl), locale: 'fr-FR' as const } });

describe('a face that has not arrived yet', () => {
  it('stands as the source’s own initial rather than an empty disc', () => {
    const page = card('https://cdn.example/face.jpg');
    const initial = page.get('[data-test="post-face-initial"]');

    expect(initial.text()).toBe('A');
    // The name is already read from the link around it; the disc is a
    // picture's place, not a second name.
    expect(initial.attributes('aria-hidden')).toBe('true');
  });

  it('keeps the initial where a source has no picture at all', () => {
    const page = card();

    expect(page.find('[data-test="post-face-initial"]').exists()).toBe(true);
    expect(page.find('.rdp-bsky-post__avatar img').exists()).toBe(false);
  });

  it('says the picture is not yet in, and says so no longer once it is', async () => {
    const page = card('https://cdn.example/face.jpg');
    const face = page.get('.rdp-bsky-post__avatar img');
    expect(face.attributes('data-shown')).toBe('false');

    await face.trigger('load');

    expect(page.get('.rdp-bsky-post__avatar img').attributes('data-shown')).toBe('true');
  });
});

describe('the disc and the picture share one place', () => {
  const styles = () => stylesFor('BlueskyPostCard');

  it('lays the avatar out as one cell, so the picture covers the disc', () => {
    expect(styles()).toMatch(/\.rdp-bsky-post__avatar \{[^}]*display: grid/);
    expect(styles()).toMatch(/\.rdp-bsky-post__avatar > \* \{[^}]*grid-area: 1 \/ 1/);
  });

  it('brings a picture in rather than snapping it in, where motion is welcome', () => {
    const fading = styles().slice(styles().indexOf('.rdp-bsky-post__avatar img'));
    expect(fading).toMatch(/@media \(prefers-reduced-motion: no-preference\)[\s\S]{0,200}transition: opacity/);
  });

  it('leaves a picture that never loads out of the way of the initial', () => {
    expect(styles()).toMatch(/img\[data-shown='false'\] \{[^}]*opacity: 0/);
  });
});

// A picture the browser already holds fires its load event before the card
// is hydrated, so a reveal that waits for that event waits for ever and the
// reader is left with a wall of initials.
describe('a face that was already in before the card was', () => {
  it('is shown without waiting for an event that has been and gone', async () => {
    // The element hydration is handed: already loaded, with no event left
    // to fire. Standing in for the browser's own cache.
    const was = {
      complete: Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete'),
      naturalWidth: Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'naturalWidth'),
    };
    Object.defineProperty(HTMLImageElement.prototype, 'complete', { get: () => true, configurable: true });
    Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', { get: () => 400, configurable: true });

    try {
      const page = card('https://cdn.example/face.jpg');
      await page.vm.$nextTick();

      expect(page.get('.rdp-bsky-post__avatar img').attributes('data-shown')).toBe('true');
    } finally {
      if (was.complete) Object.defineProperty(HTMLImageElement.prototype, 'complete', was.complete);
      if (was.naturalWidth) Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', was.naturalWidth);
    }
  });
});
