import frFR from '../locales/fr-FR.json';
import enGB from '../locales/en-GB.json';
import enUS from '../locales/en-US.json';

export type Locale = 'fr-FR' | 'en-GB' | 'en-US';

const dicts: Record<Locale, Record<string, string>> = {
  'fr-FR': frFR as Record<string, string>,
  'en-GB': enGB as Record<string, string>,
  'en-US': enUS as Record<string, string>,
};

import { AsyncLocalStorage } from 'node:async_hooks';

let currentLocale: Locale = 'fr-FR';

// One server process renders many pages at once. A module-level locale is
// shared by all of them, so the store scopes it to a single rendering and
// the module-level value is only the fallback (the browser, where there is
// one page and one reader).
const perRendering = new AsyncLocalStorage<Locale>();

export function setLocale(locale: Locale): void {
  currentLocale = locale;
}

export function getLocale(): Locale {
  return perRendering.getStore() ?? currentLocale;
}

export function withLocale<T>(locale: Locale, run: () => T): T {
  return perRendering.run(locale, run);
}

function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key) => {
    const value = vars[key];
    return value === undefined ? '' : String(value);
  });
}

export function t(
  key: string,
  vars?: Record<string, string | number>,
  locale: Locale = getLocale()
): string {
  const dict = dicts[locale] ?? dicts['fr-FR'];
  const raw = dict[key];
  if (raw === undefined) return key;
  return vars ? interpolate(raw, vars) : raw;
}
