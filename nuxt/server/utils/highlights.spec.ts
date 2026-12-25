import { describe, expect, it } from 'vitest';
import { buildHighlightsUrl } from './highlights';
import { uidForList } from '../../utils/publisher-lists';

const BASE = 'https://api.example.test';

describe('the Markdown variant asks for a list the way the API names them', () => {
  it('sends the combined list by uid, not by slug', () => {
    const url = buildHighlightsUrl({
      apiBaseUrl: BASE,
      day: '2026-07-12',
      list: 'presse-francaise-et-medias-societaires-coop-medias',
    });
    expect(url.searchParams.get('list')).toBe(
      uidForList('presse-francaise-et-medias-societaires-coop-medias'),
    );
  });

  it('sends coop-medias by uid too', () => {
    const url = buildHighlightsUrl({ apiBaseUrl: BASE, day: '2025-03-17', list: 'medias-societaires-coop-medias' });
    expect(url.searchParams.get('list')).toBe(uidForList('medias-societaires-coop-medias'));
  });

  it('still leaves the default list unspelled', () => {
    const url = buildHighlightsUrl({ apiBaseUrl: BASE, day: '2026-07-12', list: 'presse-francaise' });
    expect(url.searchParams.get('list')).toBeNull();
  });
});
