import { describe, expect, it } from 'vitest';
import { highlightsRequestUrl } from './highlights-request';
import { PUBLISHER_LIST_IDS, isDefaultList } from './publisher-lists';

const UID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const asked = { apiBaseUrl: 'https://api.example.org', from: '2026-11-14', to: '2026-11-14' };

describe('highlightsRequestUrl', () => {
  it('names every list the way the API knows it, and the default one not at all', () => {
    for (const list of PUBLISHER_LIST_IDS) {
      const named = highlightsRequestUrl({ ...asked, list }).searchParams.get('list');
      if (isDefaultList(list)) expect(named, list).toBeNull();
      else expect(named, list).toMatch(UID);
    }
  });

  it('leaves out what the caller did not ask for', () => {
    expect(highlightsRequestUrl(asked).search).toBe(
      '?distinctSources=1&includeRetweets=0&excludeMedia=1&startDate=2026-11-14&endDate=2026-11-14',
    );
  });
});
