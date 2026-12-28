// The generated artifacts name a list as the API named it; the site renamed
// its lists after their addresses. A page that reads an artifact must get the
// site's name back, or every lookup by list silently misses.

import { describe, expect, it } from 'vitest';
import { listFromApiId, inSiteVocabulary } from './artifact-vocabulary';

describe('an artifact speaks the API\'s vocabulary', () => {
  it('reads each of the API\'s names back as the site\'s', () => {
    expect(listFromApiId('fr')).toBe('presse-francaise');
    expect(listFromApiId('coop-medias')).toBe('medias-societaires-coop-medias');
    expect(listFromApiId('fr-coop-medias')).toBe(
      'presse-francaise-et-medias-societaires-coop-medias',
    );
    expect(listFromApiId('us')).toBe('us');
  });

  it('leaves a name it does not know alone, rather than guessing one', () => {
    expect(listFromApiId('something-else')).toBe('something-else');
  });

  it('renames every list an artifact names, however deeply it is nested', () => {
    const artifact = {
      presses: [{ list: 'fr', weeks: [] }, { list: 'coop-medias', weeks: [] }],
      lists: [{ list: 'fr-coop-medias', regions: { '0': [1, 2] } }],
      span: { from: '2026-01-01' },
    };

    expect(inSiteVocabulary(artifact)).toEqual({
      presses: [
        { list: 'presse-francaise', weeks: [] },
        { list: 'medias-societaires-coop-medias', weeks: [] },
      ],
      lists: [
        {
          list: 'presse-francaise-et-medias-societaires-coop-medias',
          regions: { '0': [1, 2] },
        },
      ],
      span: { from: '2026-01-01' },
    });
  });

  it('touches no other field that happens to hold one of those names', () => {
    expect(inSiteVocabulary({ lang: 'fr', list: 'fr' })).toEqual({
      lang: 'fr',
      list: 'presse-francaise',
    });
  });
});
