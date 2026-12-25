import { PUBLISHER_LISTS, type PublisherList, type PublisherListId } from './publisher-lists';

export type Locale = 'fr-FR' | 'en-US';

// The edition a reader reaches by saying nothing. Its addresses carry no
// prefix, so nothing published before the US edition existed has to move.
export const DEFAULT_LOCALE: Locale = 'fr-FR';

const PREFIXES: Record<Locale, string> = {
  'fr-FR': '',
  'en-US': 'en-US',
};

export function prefixForLocale(locale: Locale): string {
  return PREFIXES[locale];
}

export function localeFromPrefix(segment: string): Locale | undefined {
  if (segment === '') return DEFAULT_LOCALE;
  return (Object.keys(PREFIXES) as Locale[]).find(
    (locale) => PREFIXES[locale] !== '' && PREFIXES[locale] === segment,
  );
}

export function localeForList(id: PublisherListId): Locale {
  return PUBLISHER_LISTS.find((list) => list.id === id)?.locale ?? DEFAULT_LOCALE;
}

export function listsForLocale(locale: Locale): PublisherList[] {
  return PUBLISHER_LISTS.filter((list) => list.locale === locale);
}

export function defaultListForLocale(locale: Locale): PublisherListId {
  const first = listsForLocale(locale)[0];
  if (first === undefined) throw new Error(`no list belongs to ${locale}`);
  return first.id;
}
