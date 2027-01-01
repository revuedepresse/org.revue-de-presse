import { describe, expect, it } from 'vitest';
import {
  viewFollowsList,
  viewHasRanking,
  viewKeepsItsPath,
  LIST_AWARE_VIEWS,
} from './view-addresses';
import type { ViewKey } from '~/types/page-meta';

const ALL_VIEWS: ViewKey[] = [
  'main',
  'legal',
  'terms',
  'contact',
  'support',
  'sources',
  'accessibility',
  'sitemap',
  'newsletter',
  'newsletter-coop-medias',
  'year-review',
  'archive',
];

describe('viewHasRanking', () => {
  it('denies the year review a ranking, because it is computed on one', () => {
    // end-of-day only. A ?classement= on a year-review address names a
    // dimension the page does not have, so it must not be emitted and the
    // picker must not be offered.
    expect(viewHasRanking('year-review')).toBe(false);
  });

  it('leaves every other view exactly as it was', () => {
    ALL_VIEWS.filter((v) => v !== 'year-review' && v !== 'archive').forEach((view) =>
      expect(viewHasRanking(view), view).toBe(true),
    );
  });
});

describe('viewKeepsItsPath', () => {
  it('keeps the year review on its own address when the list changes', () => {
    // Without this, changing list on the review navigates to a dated page:
    // the reader asked for another list's year and got yesterday's news.
    expect(viewKeepsItsPath('year-review')).toBe(true);
  });

  it('still keeps the sources page on its own address', () => {
    expect(viewKeepsItsPath('sources')).toBe(true);
  });

  it('still sends the dated view to its dated address', () => {
    expect(viewKeepsItsPath('main')).toBe(false);
  });
});

describe('viewFollowsList', () => {
  it('carries the chosen list onto the year review', () => {
    // Arriving from Coop-médias must not silently land on the French media
    // review: that is a different set of outlets under the same heading.
    expect(viewFollowsList('year-review')).toBe(true);
  });

  it('still carries it to the dated view and the sources page', () => {
    expect(viewFollowsList('main')).toBe(true);
    expect(viewFollowsList('sources')).toBe(true);
  });

  it('does not carry it to a page that has no list', () => {
    expect(viewFollowsList('legal')).toBe(false);
    expect(viewFollowsList('sitemap')).toBe(false);
  });
});

describe('the list-aware views agree with the helpers', () => {
  it('names exactly the views that both keep their path and follow the list', () => {
    LIST_AWARE_VIEWS.forEach((view) => {
      expect(viewKeepsItsPath(view), view).toBe(true);
      expect(viewFollowsList(view), view).toBe(true);
    });
  });
});
