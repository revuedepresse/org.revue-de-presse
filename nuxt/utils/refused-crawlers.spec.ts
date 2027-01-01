import { describe, expect, it } from 'vitest';
import { isRefused, lookedAt, readRules } from './refused-crawlers';

const RULES = readRules(JSON.stringify({
  crawlers: ['ExampleCrawler'],
  refused: ['ExampleCopier'],
  addresses: ['198.51.100.7'],
  watched: ['ExampleAssistant', 'ExampleBrowser/1\\.0'],
  paths: ['^/example-private'],
}));
const NO_RULES = readRules(undefined);

const READERS = [
  'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  '',
];

const ask = (agent: string, { path = '/', address = '192.0.2.1', rules = RULES } = {}) =>
  isRefused({ agent, path, address }, rules);
const isLookedAt = (agent: string, rules = RULES) => new RegExp(lookedAt(rules)).test(agent);

describe('who is refused', () => {
  it.each(READERS)('neither refuses nor looks at "%s"', (agent) => {
    for (const rules of [RULES, NO_RULES]) {
      expect(ask(agent, { rules })).toBe(false);
      expect(isLookedAt(agent, rules)).toBe(false);
    }
  });

  it.each(['ExampleCrawler/2.0', 'ExampleCopier/2.0'])('refuses %s, named in the settings', (agent) => {
    expect(ask(agent)).toBe(true);
    expect(isLookedAt(agent)).toBe(true);
    expect(ask(agent, { rules: NO_RULES })).toBe(false);
  });

  it('serves a watched name, until its address or its path is a refused one', () => {
    expect(isLookedAt('ExampleBrowser/1.0')).toBe(true);
    expect(ask('ExampleBrowser/1.0')).toBe(false);
    expect(ask('ExampleBrowser/1.0', { address: '198.51.100.7' })).toBe(true);
    expect(ask('ExampleAssistant', { path: '/example-private/a' })).toBe(true);
  });
});

describe('the rules in the settings', () => {
  it('may be absent or empty', () => {
    expect(readRules('')).toEqual({ crawlers: [], refused: [], addresses: [], watched: [], paths: [] });
  });

  it('never appear in the error a mistake raises', () => {
    expect(() => readRules('{"refused": [ExampleCopier')).toThrow(/^The refusal rules are not JSON$/);
  });

  it.each(['[]', 'null', '"ExampleCopier"'])('are not %s', (setting) => {
    expect(() => readRules(setting)).toThrow('not a JSON object');
  });

  // An empty pattern matches everybody.
  it.each(['{"refused":[""]}', '{"refused":"ExampleCopier"}', '{"watched":[1]}'])('refuses %s', (setting) => {
    expect(() => readRules(setting)).toThrow('hold no list of names');
  });
});
