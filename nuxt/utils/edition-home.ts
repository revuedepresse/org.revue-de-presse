import { prefixForLocale, splitEdition, type Locale } from '@revue-de-presse/addresses';

// The address an edition is read from the top at: `/` for the French edition,
// `/en-US` for the US one.
export const editionHomePath = (locale: Locale): string => {
  const prefix = prefixForLocale(locale);

  return prefix === '' ? '/' : `/${prefix}`;
};

// Whether an address is its own edition's home. Splitting the edition off
// first is what makes the question edition-wide: what remains of a home is
// `/` whichever edition the address belongs to.
export const isEditionHome = (path: string): boolean => splitEdition(path).rest === '/';
