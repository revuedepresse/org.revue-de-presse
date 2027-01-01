// Keywords given a better word than the one the clustering chose. The new word
// is one the keyword's own publications write, since the page lists by it.
// The former word stays here for the addresses that carry it.

import type { Locale } from '@revue-de-presse/addresses';

export const KEYWORD_RENAMES: Record<Locale, readonly (readonly [was: string, is: string])[]> = {
  'fr-FR': [],
  'en-US': [
    ['artificial', 'AI'],
    ['agents', 'ICE'],
    ['filed', 'lawsuit'],
    ['Good', 'women'],
  ],
};

/** What an edition now calls a keyword. */
export const currentKeyword = (word: string, locale: Locale): string =>
  KEYWORD_RENAMES[locale].find(([was]) => was === word)?.[1] ?? word;
