// A page served under an alias keeps the address the reader typed. Vue
// Router resolves a query-only replace against the matched record, which is
// the prefixed path — so changing the list on /revue-de-l-annee-2025 sent
// the reader to /fr-FR/revue-de-l-annee-2025, which redirects, losing the
// open keyword with it.

import { describe, expect, it } from 'vitest';
import { sameAddressWith } from './review-address';

describe('changing one thing in the address', () => {
  it('keeps the prefixless path the reader is on', () => {
    expect(
      sameAddressWith('/revue-de-l-annee-2025', { onglet: 'sujets' }, { liste: 'us' }),
    ).toEqual({ path: '/revue-de-l-annee-2025', query: { onglet: 'sujets', liste: 'us' } });
  });

  it('keeps a prefixed path prefixed', () => {
    expect(sameAddressWith('/en-US/year-in-review-2026', {}, { onglet: 'carte' })).toEqual({
      path: '/en-US/year-in-review-2026',
      query: { onglet: 'carte' },
    });
  });

  it('drops what is set to undefined rather than writing it empty', () => {
    expect(sameAddressWith('/revue-de-l-annee-2025', { par: 'mois' }, { par: undefined })).toEqual({
      path: '/revue-de-l-annee-2025',
      query: {},
    });
  });
});
