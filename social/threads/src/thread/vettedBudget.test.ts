import { describe, expect, it } from 'vitest';
import type { PublisherList, Sidecar } from '@revue-de-presse/social-shared/sidecar';
import { fits } from './fit.ts';
import { renderDailyPost } from './renderThread.ts';

// The ten longest usernames actually vetted on Threads, paired with the longest
// publisher handles, so the post is the worst day the real data can produce.
const REAL = [
  ['alternatives-economiques.fr', 'alternatives_economiques'],
  ['splann.bsky.social', 'splannenquetes'],
  ['motherjones.com', 'motherjonesmag'],
  ['courrierinter.bsky.social', 'courrierinter'],
  ['newyorker.com', 'newyorkermag'],
  ['journalfakir.bsky.social', 'journalfakir'],
  ['france24.com', 'france24_en'],
  ['huffingtonpost.fr', 'lehuffpost'],
  ['propublica.org', 'propublica'],
  ['vox.com', 'voxdotcom'],
] as const;

const sidecar = (list: PublisherList): Sidecar => ({
  version: 1, date: '2026-09-30', list, ranking: 'reposts',
  photographed: REAL.map(([screenName], i) => ({
    rank: i + 1, screenName, publicationId: `id-${i}`,
    url: `https://bsky.app/profile/${screenName}/post/${i}`,
    text: 'x', date: '2026-09-30T11:42:51+00:00',
  })),
});

const opts = {
  videoUrl: 'https://api.revue-de-presse.org/daily-video/coop-medias-2026-09-30.mp4',
  dayUrl: 'https://revue-de-presse.org/fr-FR/actualites-du-mercredi-30-septembre-2026',
  appUrl: 'https://play.google.com/store/apps/details?id=org.revue_2_presse',
  newsletterUrl: 'https://revue-de-presse.org/lettre-quotidienne',
  accounts: REAL.map(([publisherHandle, username]) => ({ publisherHandle, username })),
};

describe('renderDailyPost: the longest vetted usernames still name all ten', () => {
  for (const list of ['fr', 'coop-medias', 'us'] as PublisherList[]) {
    it(list, () => {
      const post = renderDailyPost(sidecar(list), opts);
      // Every outlet keeps its place: the roster must not shorten on real data.
      expect((post.text.match(/\d+\. /g) ?? []).length).toBe(10);
      expect(fits(post.text)).toBe(true);
    });
  }
});
