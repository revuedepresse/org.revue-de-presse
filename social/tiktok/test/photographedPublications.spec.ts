import { describe, expect, it } from 'vitest';
import {
  PageMarkupError,
  RankingDisagreementError,
  assertRankingAgrees,
  handleFromProfileUrl,
  publicationsPhotographed,
} from '../src/render/photographedPublications.ts';

describe('handleFromProfileUrl', () => {
  it('reads the handle a profile link is built from', () => {
    expect(handleFromProfileUrl('https://bsky.app/profile/lemonde.fr')).toBe('lemonde.fr');
  });

  it('stops at the path, the query and the fragment', () => {
    expect(handleFromProfileUrl('https://bsky.app/profile/lemonde.fr/post/3abc')).toBe('lemonde.fr');
    expect(handleFromProfileUrl('https://bsky.app/profile/lemonde.fr?utm=x')).toBe('lemonde.fr');
    expect(handleFromProfileUrl('https://bsky.app/profile/lemonde.fr#top')).toBe('lemonde.fr');
  });

  it('reads nothing from a link that is not a profile', () => {
    expect(handleFromProfileUrl('https://bsky.app/profile/')).toBeUndefined();
    expect(handleFromProfileUrl('https://example.test/lemonde.fr')).toBeUndefined();
    expect(handleFromProfileUrl(null)).toBeUndefined();
    expect(handleFromProfileUrl(undefined)).toBeUndefined();
  });
});

describe('publicationsPhotographed', () => {
  it('keeps the order the pan reaches them in', () => {
    expect(
      publicationsPhotographed([
        'https://bsky.app/profile/artefr.bsky.social',
        'https://bsky.app/profile/liberation.fr',
        'https://bsky.app/profile/humanite.fr',
      ]),
    ).toEqual(['artefr.bsky.social', 'liberation.fr', 'humanite.fr']);
  });

  it('keeps a source the video shows twice, twice', () => {
    expect(
      publicationsPhotographed([
        'https://bsky.app/profile/lemonde.fr',
        'https://bsky.app/profile/lemonde.fr',
      ]),
    ).toEqual(['lemonde.fr', 'lemonde.fr']);
  });

  it('refuses a post whose source it cannot read, rather than dropping it', () => {
    expect(() =>
      publicationsPhotographed(['https://bsky.app/profile/lemonde.fr', null]),
    ).toThrow(PageMarkupError);
    expect(() => publicationsPhotographed([null])).toThrow(/post 1 of the capture/);
  });
});

describe('assertRankingAgrees', () => {
  const context = { date: '2026-12-27', list: 'fr' as const };

  it('passes when the page shows the ranking the API serves', () => {
    expect(() =>
      assertRankingAgrees(['a.fr', 'b.fr'], ['a.fr', 'b.fr', 'c.fr'], context),
    ).not.toThrow();
  });

  it('passes when the capture covers every post the page offers', () => {
    expect(() => assertRankingAgrees(['a.fr'], ['a.fr'], context)).not.toThrow();
  });

  it('refuses an order the API does not serve', () => {
    expect(() => assertRankingAgrees(['b.fr', 'a.fr'], ['a.fr', 'b.fr'], context)).toThrow(
      RankingDisagreementError,
    );
  });

  it('refuses a page showing more posts than the day is ranked on', () => {
    expect(() => assertRankingAgrees(['a.fr', 'b.fr'], ['a.fr'], context)).toThrow(
      RankingDisagreementError,
    );
  });

  it('refuses a day the API ranks on nothing at all', () => {
    expect(() => assertRankingAgrees(['a.fr'], [], context)).toThrow(RankingDisagreementError);
  });

  it('says what each side held, so the disagreement can be read off the log', () => {
    expect(() => assertRankingAgrees(['b.fr'], ['a.fr'], context)).toThrow(
      /captured \[b\.fr\], ranked \[a\.fr\]/,
    );
  });
});
