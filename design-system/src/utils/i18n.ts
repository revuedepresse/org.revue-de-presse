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

// Scoped to one rendering, since a server process renders many at once;
// currentLocale is only the fallback. Held on globalThis so every bundle
// that carries a copy of this module shares the one store. A browser has one
// page and one reader and no async_hooks to build it with, so there it stays
// absent and currentLocale answers on its own.
const STORE = Symbol.for('revue-de-presse.i18n.per-rendering');
const globals = globalThis as unknown as Record<symbol, AsyncLocalStorage<Locale> | undefined>;

export function perRenderingStore(): AsyncLocalStorage<Locale> | undefined {
  if (typeof AsyncLocalStorage !== 'function') return undefined;

  return globals[STORE] ?? (globals[STORE] = new AsyncLocalStorage<Locale>());
}

export function setLocale(locale: Locale): void {
  currentLocale = locale;
}

export function getLocale(): Locale {
  return perRenderingStore()?.getStore() ?? currentLocale;
}

export function withLocale<T>(locale: Locale, run: () => T): T {
  const store = perRenderingStore();
  if (store === undefined) {
    const was = currentLocale;
    currentLocale = locale;
    try {
      return run();
    } finally {
      currentLocale = was;
    }
  }

  return store.run(locale, run);
}

// withLocale for a caller holding no function to wrap: binds the store to the
// context already running, which everything it awaits inherits.
export function enterLocale(locale: Locale): void {
  const store = perRenderingStore();
  if (store === undefined) return setLocale(locale);

  store.enterWith(locale);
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

// Place suffixes per language; Intl picks the rule, this names the spelling.
const ORDINAL_SUFFIXES: Record<Locale, Partial<Record<Intl.LDMLPluralRule, string>>> = {
  'fr-FR': { one: 're', other: 'e' },
  'en-GB': { one: 'st', two: 'nd', few: 'rd', other: 'th' },
  'en-US': { one: 'st', two: 'nd', few: 'rd', other: 'th' },
};

export function ordinal(value: number, locale: Locale = getLocale()): string {
  const suffixes = ORDINAL_SUFFIXES[locale] ?? ORDINAL_SUFFIXES['fr-FR'];
  const rule = new Intl.PluralRules(locale, { type: 'ordinal' }).select(value);

  return `${value}${suffixes[rule] ?? suffixes.other ?? ''}`;
}
