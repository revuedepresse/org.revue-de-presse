import frFR from '../locales/fr-FR.json';
import enGB from '../locales/en-GB.json';
import enUS from '../locales/en-US.json';
import { ref } from 'vue';

export type Locale = 'fr-FR' | 'en-GB' | 'en-US';

const dicts: Record<Locale, Record<string, string>> = {
  'fr-FR': frFR as Record<string, string>,
  'en-GB': enGB as Record<string, string>,
  'en-US': enUS as Record<string, string>,
};

import type { AsyncLocalStorage } from 'node:async_hooks';

// The fallback itself, reactive: the shell stays mounted when a reader
// changes edition, and a plain variable would leave every t() read keeping
// the language of the last full load. One bundle instantiates this module
// once, so a module-level ref is the one locale all its readers share.
const currentLocale = ref<Locale>('fr-FR');

// Scoped to one rendering, since a server process renders many at once;
// currentLocale is only the fallback. Held on globalThis so every bundle
// that carries a copy of this module shares the one store. A browser has one
// page and one reader and no async_hooks to build it with, so there it stays
// absent and currentLocale answers on its own.
const STORE = Symbol.for('revue-de-presse.i18n.per-rendering');
const globals = globalThis as unknown as Record<symbol, AsyncLocalStorage<Locale> | undefined>;

type AsyncLocalStorageClass = new () => AsyncLocalStorage<Locale>;

// This module is bundled for the browser too, where a static import of
// node:async_hooks is replaced by a stub that throws on any access — a
// `typeof` on the imported binding included. Reaching the class through the
// runtime instead keeps the name out of the bundle, so a browser simply
// finds nothing here.
function asyncLocalStorageClass(): AsyncLocalStorageClass | undefined {
  const runtime = globalThis as {
    AsyncLocalStorage?: AsyncLocalStorageClass;
    process?: { getBuiltinModule?: (id: string) => unknown };
  };

  if (typeof runtime.AsyncLocalStorage === 'function') return runtime.AsyncLocalStorage;

  const builtin = runtime.process?.getBuiltinModule?.('node:async_hooks') as
    | { AsyncLocalStorage?: AsyncLocalStorageClass }
    | undefined;

  return typeof builtin?.AsyncLocalStorage === 'function' ? builtin.AsyncLocalStorage : undefined;
}

export function perRenderingStore(): AsyncLocalStorage<Locale> | undefined {
  const Store = asyncLocalStorageClass();
  if (Store === undefined) return undefined;

  return globals[STORE] ?? (globals[STORE] = new Store());
}

export function setLocale(locale: Locale): void {
  currentLocale.value = locale;
}

export function getLocale(): Locale {
  return perRenderingStore()?.getStore() ?? currentLocale.value;
}

export function withLocale<T>(locale: Locale, run: () => T): T {
  const store = perRenderingStore();
  if (store === undefined) {
    const was = currentLocale.value;
    currentLocale.value = locale;
    try {
      return run();
    } finally {
      currentLocale.value = was;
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

// A key may carry a form for a count of one under `<key>.one`. French and
// English agree on where the line falls, and nothing here counts in a
// language that draws it elsewhere.
const formOf = (
  dict: Record<string, string>,
  key: string,
  vars?: Record<string, string | number>,
): string | undefined => {
  const count = vars?.count;
  const one = typeof count === 'number' ? count === 1 : String(count ?? '') === '1';
  return one ? dict[`${key}.one`] : undefined;
};

export function t(
  key: string,
  vars?: Record<string, string | number>,
  locale: Locale = getLocale()
): string {
  const dict = dicts[locale] ?? dicts['fr-FR'];
  const raw = formOf(dict, key, vars) ?? dict[key];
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
