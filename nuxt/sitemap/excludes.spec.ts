import { afterEach, describe, expect, it } from 'vitest';
import { editionSitemapExcludes } from './excludes';

// The suite runs with the edition flag set (vitest.config.ts), so a claim
// about the unflagged site clears it for the test that makes it.
const withFlag = (enabled: boolean) => {
  if (enabled) process.env.NUXT_PUBLIC_US_EDITION_ENABLED = 'true';
  else delete process.env.NUXT_PUBLIC_US_EDITION_ENABLED;
};

afterEach(() => withFlag(true));

describe('while the US edition is unpublished', () => {
  it('leaves out every one of its addresses', () => {
    withFlag(false);
    expect(editionSitemapExcludes()).toEqual(expect.arrayContaining(['/en-US', '/en-US/**']));
  });

  it('leaves out the prefixed French spelling, which redirects', () => {
    withFlag(false);
    // The pages live under pages/fr-FR, so auto-discovery finds /fr-FR/…
    // while the addresses the site serves — and urls() emits — have no prefix.
    expect(editionSitemapExcludes()).toEqual(expect.arrayContaining(['/fr-FR', '/fr-FR/**']));
  });

  it('names no French address it would have to list twice', () => {
    withFlag(false);
    expect(editionSitemapExcludes()).not.toContain('/fr-FR/nous-contacter');
  });
});

describe('once the US edition is published', () => {
  it('keeps both editions, each without its unadvertised pages', () => {
    withFlag(true);
    const excluded = editionSitemapExcludes();

    expect(excluded).not.toContain('/fr-FR');
    expect(excluded).not.toContain('/en-US');
    expect(excluded).toEqual(
      expect.arrayContaining([
        '/fr-FR/en-direct',
        '/fr-FR/en-direct/**',
        '/fr-FR/lettre-quotidienne',
        '/fr-FR/lettre-quotidienne-coop-medias',
        '/en-US/live',
        '/en-US/live/**',
        '/en-US/daily-newsletter',
      ]),
    );
  });

  it('suppresses both editions\u2019 dated placeholders', () => {
    withFlag(true);
    expect(editionSitemapExcludes()).toEqual(
      expect.arrayContaining(['/fr-FR/[day]', '/fr-FR/[day]/**', '/en-US/[day]', '/en-US/[day]/**']),
    );
  });
});

describe('whichever way the flag is set', () => {
  it('never excludes the whole site', () => {
    for (const enabled of [false, true]) {
      withFlag(enabled);
      expect(editionSitemapExcludes()).not.toContain('');
      expect(editionSitemapExcludes()).not.toContain('/**');
    }
  });
});
