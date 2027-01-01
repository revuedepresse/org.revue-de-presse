import {
  SITE_ORIGIN,
  pageForSegment,
  pathForPage,
  splitEdition,
  usEditionEnabled,
  type EditionPage,
  type Locale,
} from '@revue-de-presse/addresses';

// The pages that say the same thing in both languages. The days, the sources,
// the letters and the reviews are about different media in each edition.
const TRANSLATED: EditionPage[] = ['legal', 'terms', 'contact', 'support', 'accessibility', 'sitemap'];

const LOCALES: Locale[] = ['fr-FR', 'en-US'];

export type LanguageAlternate = { rel: 'alternate'; hreflang: Locale; href: string };

/** Each language a page is offered in, itself included, or none. */
export const languageAlternatesFor = (
  path: string,
  enabled: boolean = usEditionEnabled(),
): LanguageAlternate[] => {
  if (!enabled) return [];
  const { locale, rest } = splitEdition(path);
  const page = pageForSegment(rest.slice(1), locale);
  if (page === undefined || !TRANSLATED.includes(page)) return [];

  return LOCALES.map((hreflang) => ({
    rel: 'alternate',
    hreflang,
    href: `${SITE_ORIGIN}${pathForPage(page, hreflang, enabled)}`,
  }));
};
