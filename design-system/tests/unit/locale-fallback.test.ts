// @vitest-environment happy-dom
// A component given no locale falls back to the rendering's, not to French.
// Hardcoding 'fr-FR' is why an English page dated its posts "vendredi 2
// janvier 2026": the review never passes a locale down to the cards.

import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { mount } from '@vue/test-utils';
import { enterLocale } from '../../src/utils/i18n';
import BlueskyPostCard from '../../src/components/BlueskyPostCard.vue';

const COMPONENTS = join(import.meta.dirname, '..', '..', 'src', 'components');

describe('a component with no locale of its own', () => {
  it('names no locale as a fallback, anywhere', () => {
    const guilty = readdirSync(COMPONENTS)
      .filter((name) => name.endsWith('.vue'))
      .filter((name) => /locale \?\? ['"]fr-FR['"]/.test(readFileSync(join(COMPONENTS, name), 'utf8')));

    expect(guilty, 'these fall back to French rather than to the rendering').toEqual([]);
  });

  it('dates a post in the language the page is being read in', () => {
    enterLocale('en-US');
    const page = mount(BlueskyPostCard, {
      props: {
        post: {
          id: 'one',
          authorName: 'ProPublica',
          authorHandle: 'propublica.org',
          authorAvatarUrl: 'https://cdn.bsky.app/img/avatar/plain/x/y@jpeg',
          body: 'A headline',
          publishedAt: new Date('2026-01-02T09:00:00'),
          metrics: { replies: 0, reposts: 10, likes: 40 },
          publicationUrl: '/2026-01-02/news',
        },
      },
    });
    enterLocale('fr-FR');

    expect(page.text()).not.toMatch(/vendredi|janvier/);
    expect(page.text()).toMatch(/Friday|January/);
  });
});
