import { describe, expect, it } from 'vitest';
import { budgetOf, issueFrom, ISSUE_TEXT_LIMIT, readerIssue, worthSaying, type Issue } from './issue-report';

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

describe('what a reader’s page sends', () => {
  it('is each fault once, and five at most', () => {
    const isWorthSaying = worthSaying();
    expect(isWorthSaying(met())).toBe(true);
    expect(isWorthSaying(met())).toBe(false);
    const sent = Array.from({ length: 50 }, (_, at) => isWorthSaying(met({ message: `fault ${at}` })));
    expect(sent.filter(Boolean)).toHaveLength(4);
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

describe('a budget', () => {
  it('keeps so many, says once that it is spent, and opens again', () => {
    const mayKeep = budgetOf(2, 1_000);
    expect([0, 1, 2, 3, 1_000].map((now) => mayKeep(now))).toEqual([
      { kept: true, last: false },
      { kept: true, last: false },
      { kept: false, last: true },
      { kept: false, last: false },
      { kept: true, last: false },
    ]);
  });
});
