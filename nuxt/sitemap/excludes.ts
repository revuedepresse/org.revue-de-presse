// Which addresses the sitemap leaves out, read from the edition catalogue so
// that the file follows the flag instead of restating one of its two states.
//
// Pure TS — no Vue/Nuxt deps — so nuxt.config.ts can import this directly.

import {
  editionRoot,
  isPublished,
  segmentsFor,
  usEditionEnabled,
  type Locale,
} from '@revue-de-presse/addresses';
import { PUBLISHER_LISTS } from '../utils/publisher-lists';

const LOCALES: Locale[] = ['fr-FR', 'en-US'];

// The newsletters answer to no segment in the catalogue: each edition's signup
// names its own lists, so they are spelled here, as the redirect middleware
// spells the French pair.
const NEWSLETTER_SEGMENTS: Record<Locale, string[]> = {
  'fr-FR': ['lettre-quotidienne', 'lettre-quotidienne-coop-medias'],
  'en-US': ['daily-newsletter'],
};

// An edition is published when any of its lists is.
const isEditionPublished = (locale: Locale, enabled: boolean): boolean =>
  PUBLISHER_LISTS.some((list) => list.locale === locale && isPublished(list.id, enabled));

// Everything under one edition, as auto-discovery spells it.
const wholeEdition = (prefix: string): string[] => [prefix, `${prefix}/**`];

// Addresses an edition serves but does not advertise: the live page, which
// reports the day in progress, the dated routes' own placeholders, which would
// otherwise reach the file as literal `[day]`, and the newsletters.
const unadvertised = (locale: Locale, prefix: string): string[] => [
  `${prefix}/${segmentsFor(locale).live}`,
  `${prefix}/${segmentsFor(locale).live}/**`,
  `${prefix}/[day]`,
  `${prefix}/[day]/**`,
  `${prefix}/${segmentsFor(locale).archive}/[month]`,
  `${prefix}/${segmentsFor(locale).archive}/[month]/**`,
  ...NEWSLETTER_SEGMENTS[locale].map((segment) => `${prefix}/${segment}`),
];

export const editionSitemapExcludes = (enabled: boolean = usEditionEnabled()): string[] =>
  LOCALES.flatMap((locale) => {
    // The page files live under the prefix whichever way the flag is set, so
    // this is the spelling auto-discovery finds, and the one to exclude by.
    const asDiscovered = editionRoot(locale, true);

    if (!isEditionPublished(locale, enabled)) return wholeEdition(asDiscovered);

    // The flag can leave a published edition canonically unprefixed. The
    // prefixed spelling then redirects, and `urls()` supplies the canonical
    // one, so the discovered spelling must go whole.
    if (editionRoot(locale, enabled) !== asDiscovered) return wholeEdition(asDiscovered);

    return unadvertised(locale, asDiscovered);
  });
