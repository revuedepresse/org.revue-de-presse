import { describe, expect, it } from 'vitest';
import { issueFrom, ISSUE_TEXT_LIMIT, type Issue } from './issue-report';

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
