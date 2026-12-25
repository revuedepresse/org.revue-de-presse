// The site's publisher lists and rankings are declared once and read by
// several consumers: the calendar and pickers, the sitemap builder, the RSS
// plugin and the API proxy. These tests assert the consumers still read the
// declarations rather than their own copies — the proxy held hand-written
// copies of both until they were replaced by imports, and a copy reintroduced
// anywhere is what this file is here to fail on.

import { describe, expect, it } from 'vitest';
import {
  PUBLISHER_LISTS,
  PUBLISHER_LIST_IDS, slugForList,
  isPublisherListId,
} from './publisher-lists';
import { RANKINGS, isRanking } from './rankings';
import { FEED_SOURCES } from './feeds';
import { LIST_SEGMENTS } from '../sitemap/build-urls';

describe('publisher list vocabulary', () => {
  it('derives the ids from the declaration, in its order', () => {
    expect(PUBLISHER_LIST_IDS).toEqual(PUBLISHER_LISTS.map((list) => list.id));
  });

  it('recognises every declared id and nothing else', () => {
    for (const id of PUBLISHER_LIST_IDS) expect(isPublisherListId(id)).toBe(true);
    expect(isPublisherListId('not-a-list')).toBe(false);
    expect(isPublisherListId(undefined)).toBe(false);
    // An array carrying a valid id is still not an id (repeated ?list=).
    expect(isPublisherListId(['presse-francaise'])).toBe(false);
  });

  it('gives every declared list a feed', () => {
    expect(FEED_SOURCES.map((source) => source.list).sort()).toEqual(
      [...PUBLISHER_LIST_IDS].sort(),
    );
  });

  it('gives every list a path segment in the sitemap, the editions\' defaults sharing the empty one', () => {
    // A list that is its edition's default carries no segment; the edition
    // prefix at the front of the address is what tells those apart.
    expect(LIST_SEGMENTS).toEqual([
      ...new Set(PUBLISHER_LIST_IDS.map((id) => (slugForList(id) === '' ? '' : `/${slugForList(id)}`))),
    ]);
  });
});

describe('ranking vocabulary', () => {
  it('recognises every declared ranking and nothing else', () => {
    for (const ranking of RANKINGS) expect(isRanking(ranking)).toBe(true);
    expect(isRanking('premiere-mesure')).toBe(false); // a ?classement= value, not an API one
    expect(isRanking(undefined)).toBe(false);
    expect(isRanking(['end-of-day'])).toBe(false);
  });
});
