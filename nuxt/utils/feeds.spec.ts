import { afterEach, describe, it, expect } from 'vitest';
import {
  FEED_ORIGIN,
  FEED_SOURCES,
  feedLink,
  feedSourceByPath,
  publishedFeedSourcesFor,
} from './feeds';
import { PUBLISHER_LISTS, type PublisherListId } from './publisher-lists';
import type { Locale } from '@revue-de-presse/addresses';

describe('FEED_SOURCES', () => {
  it('publishes one feed per publisher list, in the order the site offers them', () => {
    expect(FEED_SOURCES.map((source) => source.list)).toEqual(
      PUBLISHER_LISTS.map((list) => list.id),
    );
  });

  it('gives each feed its own path', () => {
    const paths = FEED_SOURCES.map((source) => source.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) {
      expect(path).toMatch(/^\/[a-z0-9-]+\.xml$/);
    }
  });

  // A feed reader shows the channel title and description as the name of the
  // subscription, and /feed.xml has been subscribed to under these for years.
  it('leaves the French media feed exactly where and what it was', () => {
    const [fr] = FEED_SOURCES;
    expect(fr.path).toBe('/feed.xml');
    expect(fr.list).toBe('presse-francaise');
    expect(fr.title).toBe('Revue de presse');
    expect(fr.description).toBe(
      'Retrouver chaque jour 10 publications médias ayant été parmi les plus relayées la veille.',
    );
  });

  it('names its list in every other feed, title and description alike', () => {
    for (const source of FEED_SOURCES.slice(1)) {
      const label = PUBLISHER_LISTS.find((list) => list.id === source.list)!.label;
      expect(source.title).toBe(`Revue de presse — ${label}`);
      expect(source.description.length).toBeGreaterThan(0);
      expect(source.description).not.toBe(FEED_SOURCES[0]?.description);
    }
  });
});

describe('feedLink', () => {
  // The suite runs with the edition flag set (vitest.config.ts), so the test
  // about the unflagged site clears it and puts it back.
  const withFlag = (enabled: boolean) => {
    if (enabled) process.env.NUXT_PUBLIC_US_EDITION_ENABLED = 'true';
    else delete process.env.NUXT_PUBLIC_US_EDITION_ENABLED;
  };

  afterEach(() => withFlag(true));

  const linkFor = (list: PublisherListId): string => {
    const source = FEED_SOURCES.find((candidate) => candidate.list === list);
    expect(source, `no feed declared for ${list}`).toBeDefined();

    return feedLink(source!);
  };

  // Looked up by list rather than by position, so a reordering of the feeds
  // does not quietly change which one each address is asserted against.
  it('points each feed at the home of its own edition', () => {
    withFlag(true);
    expect(linkFor('presse-francaise')).toBe(`${FEED_ORIGIN}/fr-FR`);
    expect(linkFor('medias-societaires-coop-medias')).toBe(
      `${FEED_ORIGIN}/fr-FR?liste=medias-societaires-coop-medias`,
    );
  });

  // The US list is its edition's default, so it takes no ?liste=. Naming it by
  // slug would have addressed the French home with an empty list.
  it('sends the US feed to the US edition, not to a list on the French page', () => {
    withFlag(true);
    expect(linkFor('us')).toBe(`${FEED_ORIGIN}/en-US`);
  });

  it('keeps the French addresses unprefixed until the edition work is live', () => {
    withFlag(false);
    expect(linkFor('presse-francaise')).toBe(FEED_ORIGIN);
    expect(linkFor('medias-societaires-coop-medias')).toBe(
      `${FEED_ORIGIN}/?liste=medias-societaires-coop-medias`,
    );
    expect(linkFor('presse-francaise-et-medias-societaires-coop-medias')).toBe(
      `${FEED_ORIGIN}/?liste=presse-francaise-et-medias-societaires-coop-medias`,
    );
  });
});

describe('feedSourceByPath', () => {
  it('finds the feed a request is for', () => {
    expect(feedSourceByPath('/feed-coop-medias.xml')?.list).toBe('medias-societaires-coop-medias');
  });

  it('answers nothing for a path that is not a feed, so the plugin stays out of it', () => {
    expect(feedSourceByPath('/sitemap.xml')).toBeUndefined();
    expect(feedSourceByPath(undefined)).toBeUndefined();
  });
});

describe('the feeds an edition advertises', () => {
  const withFlag = (enabled: boolean) => {
    if (enabled) process.env.NUXT_PUBLIC_US_EDITION_ENABLED = 'true';
    else delete process.env.NUXT_PUBLIC_US_EDITION_ENABLED;
  };

  afterEach(() => withFlag(true));

  const pathsFor = (locale: Locale) => publishedFeedSourcesFor(locale).map((source) => source.path);

  it('offers a reader of the French edition the French feeds alone', () => {
    withFlag(true);
    expect(pathsFor('fr-FR')).toEqual([
      '/feed.xml',
      '/feed-coop-medias.xml',
      '/feed-fr-coop-medias.xml',
    ]);
  });

  // A feed reader handed the US edition's address subscribed to the French
  // media: the three French feeds were in the head of every page the site
  // served, whichever edition it was.
  it('offers a reader of the US edition its own feed alone', () => {
    withFlag(true);
    expect(pathsFor('en-US')).toEqual(['/feed-us.xml']);
  });

  it('offers the US edition nothing until its flag is on', () => {
    withFlag(false);
    expect(pathsFor('en-US')).toEqual([]);
    expect(pathsFor('fr-FR')).toHaveLength(3);
  });
});
