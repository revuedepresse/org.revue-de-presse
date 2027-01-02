import { describe, expect, it } from 'vitest';
import { budgetOf, isAmongReporting, issueFrom, ISSUE_TEXT_LIMIT, pageToName, patternOf, readerIssue, worthSaying, type Issue } from './issue-report';

const seen = {
  at: '2026-12-26T10:00:00.000Z',
  page: 'https://example.org/revue-de-l-annee-2026',
  agent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
  viewport: { width: 390, height: 844 },
};

describe('issueFrom', () => {
  it('reads an Error as what broke and where', () => {
    const issue = issueFrom({ kind: 'error', error: new TypeError('x is not a function') }, seen);
    expect(issue).toMatchObject({
      kind: 'error',
      name: 'TypeError',
      message: 'x is not a function',
      page: seen.page,
      agent: seen.agent,
      viewport: '390×844',
    });
    expect(issue.stack).toContain('issue-report.spec');
  });

  it('keeps a warning that is only words', () => {
    const issue = issueFrom({ kind: 'warning', message: 'Hydration text mismatch' }, seen);
    expect(issue).toMatchObject({ kind: 'warning', message: 'Hydration text mismatch' });
    expect(issue.name).toBeUndefined();
  });

  it('says something rather than nothing when a page throws a bare value', () => {
    expect(issueFrom({ kind: 'error', error: 'boom' }, seen).message).toBe('boom');
    expect(issueFrom({ kind: 'error', error: undefined }, seen).message).toBe('Unknown error');
  });

  it('cuts a runaway message, so one page cannot flood the collector', () => {
    const long = 'x'.repeat(ISSUE_TEXT_LIMIT * 3);
    expect(issueFrom({ kind: 'error', message: long }, seen).message).toHaveLength(ISSUE_TEXT_LIMIT);
  });

  it('cuts a runaway stack the same way', () => {
    const error = new Error('deep');
    error.stack = 'y'.repeat(ISSUE_TEXT_LIMIT * 3);
    expect(issueFrom({ kind: 'error', error }, seen).stack).toHaveLength(ISSUE_TEXT_LIMIT);
  });

  it('timestamps the report, since the phone and the collector are two clocks', () => {
    expect(issueFrom({ kind: 'error', message: 'a' }, seen).at).toBe(seen.at);
  });

  it('reads a rejected promise as an error of its own kind', () => {
    const issue: Issue = issueFrom(
      { kind: 'rejection', error: new Error('fetch failed') },
      seen,
    );
    expect(issue.kind).toBe('rejection');
    expect(issue.message).toBe('fetch failed');
  });
});

const met = (over: Partial<Issue> = {}): Issue => ({
  kind: 'error',
  name: 'TypeError',
  message: 'x is not a function',
  at: seen.at,
  page: 'https://example.org/fr-FR/plan-du-site',
  agent: seen.agent,
  viewport: '390×844',
  ...over,
});

describe('what is kept of a fault a reader met', () => {
  it('names the page by its path, never by what its query carried', () => {
    const kept = readerIssue(met({ page: 'https://example.org/live?mail=someone@example.org#here' }), 'example.org');
    expect(kept?.path).toBe('/live');
    expect(JSON.stringify(kept)).not.toContain('someone');
  });

  it('drops the query of every address in the message and the stack', () => {
    const kept = readerIssue(
      met({
        message: 'GET https://example.org/api?token=secret failed',
        stack: 'at a (https://example.org/_nuxt/a.js?token=secret:1:2)',
      }),
      'example.org',
    );
    expect(kept?.message).toBe('GET https://example.org/api failed');
    expect(kept?.stack).toBe('at a (https://example.org/_nuxt/a.js:1:2)');
  });

  it('keeps one report to one line, whatever it holds', () => {
    const planted = 'a\r\n{"level":60}\u001b[2J\u2028b\u202ec';
    const kept = readerIssue(met({ message: planted, stack: `${planted}\n${planted}`, agent: planted }), 'example.org');
    expect(JSON.stringify(kept)).not.toMatch(/[\p{Cc}\p{Cf}\u2028\u2029]|\\[nru]/u);
  });

  it('is small, however much was sent', () => {
    const long = `${'z'.repeat(1999)}\n`;
    const kept = readerIssue(met({ message: long, name: long, stack: long.repeat(40), agent: long }), 'example.org');
    expect(JSON.stringify(kept).length).toBeLessThan(4_000);
  });

  it.each([
    ['a warning', { kind: 'warning' as const }],
    ['a page of another site', { page: 'https://example.com/' }],
    ['no address', { page: 'javascript' }],
    ['no viewport', { viewport: '<b>' }],
  ])('refuses %s', (_what, over) => {
    expect(readerIssue(met(over), 'example.org')).toBeUndefined();
  });
});

describe('the share of page loads that report', () => {
  const among = (share: string | number): number =>
    Array.from({ length: 100 }, (_, at) => at / 100).filter((draw) => isAmongReporting(share, draw)).length;

  it.each([
    [1, 100],
    ['1', 100],
    [0, 0],
    ['0', 0],
    [0.25, 25],
  ])('is the one asked for: %o', (share, count) => {
    expect(among(share)).toBe(count);
  });

  it.each(['', 'all', '5%', 5, -1])('is one in twenty where %o says nothing usable', (share) => {
    expect(among(share)).toBe(5);
  });
});

describe('what a reader’s page sends', () => {
  it('is each pattern once, and five at most', () => {
    const isWorthSaying = worthSaying();
    expect(isWorthSaying(met())).toBe(true);
    expect(isWorthSaying(met())).toBe(false);
    expect(isWorthSaying(met({ message: 'post 1' }))).toBe(true);
    expect(isWorthSaying(met({ message: 'post 2' }))).toBe(false);
    const sent = Array.from({ length: 50 }, (_, at) => isWorthSaying(met({ message: `fault ${'z'.repeat(at)}` })));
    expect(sent.filter(Boolean)).toHaveLength(3);
  });

  it.each([
    { stack: 'at a (chrome-extension://abc/a.js:1:1)' },
    { message: 'Script error.' },
    { message: 'ResizeObserver loop completed with undelivered notifications.' },
    { kind: 'warning' as const },
  ])('is not a fault that is not ours: %o', (over) => {
    expect(worthSaying()(met(over))).toBe(false);
  });
});

describe('the pattern of a fault', () => {
  const of = (message: string, name = 'Error'): string => patternOf({ name, message });

  it.each([
    ['numbers', 'Failed to load post 123', 'Failed to load post 4,567.8'],
    ['addresses', 'GET https://a.org/x/1 failed', 'GET https://b.org/y failed'],
    ['script files', 'no module /_nuxt/Bx3f.js', 'no module /_nuxt/Zk_a-9.js'],
    ['quoted values', "No list named 'fr'", "No list named 'us'"],
    ['identifiers', 'no 0b8f1c9e-aaaa-4bbb-8ccc-123456789abc', 'no abcdefab-1234-4bbb-8ccc-abcdefabcdef'],
    ['record keys', 'no record 3lbcwg7qq3z2h', 'no record 3mymhj5akx32w'],
  ])('is the same whatever the %s', (_what, one, other) => {
    expect(of(one)).toBe(of(other));
  });

  it('tells apart other messages and other types', () => {
    expect(of("Can't read, won't write")).toBe("Error: Can't read, won't write");
    expect(of('a')).not.toBe(of('b'));
    expect(of('a', 'TypeError')).not.toBe(of('a', 'RangeError'));
  });

  it('tells apart the properties a script failed to reach', () => {
    const reading = (key: string): string => of(`Cannot read properties of undefined (reading '${key}')`);
    expect(reading('title')).toBe('Error: Cannot read properties of undefined (reading title)');
    expect(reading('title')).not.toBe(reading('author'));
    expect(reading('0')).toBe(reading('12'));
  });

  it('takes no time on a message made to slow it down', () => {
    const began = performance.now();
    for (const piece of ['"', "'", '`', 'a', '1', '1.', 'a-', 'http://', '/_nuxt/', '«', ' ', 'abcdef12-', "(reading '"]) {
      of(piece.repeat(ISSUE_TEXT_LIMIT));
    }
    expect(performance.now() - began).toBeLessThan(500);
  });
});

describe('a budget', () => {
  const budget = () => budgetOf({ most: 3, each: 2, stretch: 1_000 });

  it('keeps so many of one pattern, and leaves the rest to others', () => {
    const { take } = budget();
    expect([take('a', 0), take('a', 1), take('a', 2), take('b', 3), take('c', 4)]).toEqual([
      'kept',
      'kept',
      'refused',
      'last',
      'refused',
    ]);
  });

  it('says when it is spent, and opens again', () => {
    const { take, isSpent } = budget();
    ['a', 'b', 'c'].forEach((pattern) => take(pattern, 0));
    expect([isSpent(999), isSpent(1_000), take('a', 1_001)]).toEqual([true, false, 'kept']);
  });
});

describe('the page a report names', () => {
  it.each([
    ['https://example.org/studio/k3y?problem=busy', 'https://example.org/studio/-?problem=busy'],
    ['https://example.org/studio/k3y/more#x', 'https://example.org/studio/-#x'],
    ['https://example.org/fr-FR/2026-12-31', 'https://example.org/fr-FR/2026-12-31'],
  ])('names %s as %s', (href, named) => {
    expect(pageToName(href)).toBe(named);
  });
});
