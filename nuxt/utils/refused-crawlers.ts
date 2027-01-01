/**
 * Who the site does not serve. The names are kept in the deployment's settings,
 * never here.
 *
 * Imported at the edge too, by file name: nothing here may import anything.
 */
/** Kept in the deployment's settings, as JSON; names and paths are patterns. */
interface Rules {
  /** Crawlers, by the name robots.txt tells them to stay away under. */
  crawlers: readonly string[];
  /** Refused like them, and named nowhere. */
  refused: readonly string[];
  addresses: readonly string[];
  /** Served, unless the address or the path asked for is a refused one. */
  watched: readonly string[];
  paths: readonly string[];
}

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

const isName = (value: Json): value is string => typeof value === 'string' && value !== '';

const listOf = (kind: string, value: Json = []): string[] => {
  if (!Array.isArray(value) || !value.every(isName)) {
    throw new Error(`The refusal rules hold no list of names under "${kind}"`);
  }
  return value;
};

const parsed = (setting: string): Json => {
  try {
    return JSON.parse(setting);
  } catch {
    // The parser's own message quotes what it read.
    throw new Error('The refusal rules are not JSON');
  }
};

export const readRules = (setting: string | undefined): Rules => {
  const given = parsed(setting || '{}');
  if (typeof given !== 'object' || given === null || Array.isArray(given)) {
    throw new Error('The refusal rules are not a JSON object');
  }
  return {
    crawlers: listOf('crawlers', given.crawlers),
    refused: listOf('refused', given.refused),
    addresses: listOf('addresses', given.addresses),
    watched: listOf('watched', given.watched),
    paths: listOf('paths', given.paths),
  };
};

const NOBODY = '[^\\s\\S]';

const anyOf = (patterns: readonly string[]): string =>
  patterns.length === 0 ? NOBODY : `(${patterns.join('|')})`;

const matches = (patterns: readonly string[], value: string): boolean =>
  new RegExp(anyOf(patterns), 'i').test(value);

/** What a User-Agent must match for the edge to look at the request at all. */
export const lookedAt = (rules: Rules): string =>
  anyOf([...rules.crawlers, ...rules.refused, ...rules.watched]);

export const isRefused = (
  asked: { agent: string; path: string; address: string },
  rules: Rules,
): boolean =>
  matches([...rules.crawlers, ...rules.refused], asked.agent)
  || rules.addresses.includes(asked.address)
  || (matches(rules.watched, asked.agent) && matches(rules.paths, asked.path));
