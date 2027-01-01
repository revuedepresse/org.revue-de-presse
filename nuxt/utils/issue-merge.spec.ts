import { describe, expect, it } from 'vitest';
import { described, merged, metIn, type Met } from './issue-merge';

const line = (over: object = {}, time = 1_000): string =>
  JSON.stringify({
    level: 50,
    time,
    pageError: { fingerprint: 'abc', name: 'TypeError', message: 'post 1', path: '/live', stack: 'a | b', ...over },
    msg: 'page error',
  });

const allOf = (...lines: string[]): Met[] => lines.flatMap((text) => metIn(text) ?? []);

describe('the page error a line holds', () => {
  it.each([
    ['bare', line()],
    ['after a prefix', `2027-01-01T00:00:00Z INFO ${line()}`],
    ['in the JSON of the host', JSON.stringify({ level: 'error', message: line() })],
  ])('is read %s', (_how, text) => {
    expect(metIn(text)).toMatchObject({ fingerprint: 'abc', path: '/live', time: 1_000 });
  });

  it.each(['', 'GET / 200', '{"level":30,"msg":"x"}', '{"pageError":1}', '{', '[1]'])('is none in %s', (text) => {
    expect(metIn(text)).toBeUndefined();
  });

  it('holds nothing that could drive a terminal', () => {
    expect(metIn(line({ message: 'a\u001b[2Jb' }))?.message).toBe('a [2Jb');
  });
});

describe('merged page errors', () => {
  it('are one group per fingerprint, the most frequent first', () => {
    const groups = merged(
      allOf(
        line({ fingerprint: 'rare', message: 'other' }),
        line({}, 3_000),
        line({ message: 'post 2', path: '/', stack: 'c' }, 2_000),
      ),
    );
    expect(groups.map(({ fingerprint, count }) => [fingerprint, count])).toEqual([['abc', 2], ['rare', 1]]);
    expect(groups[0]).toMatchObject({ first: 2_000, last: 3_000, pattern: 'TypeError: post <number>' });
    expect([...(groups[0]?.stacks.keys() ?? [])]).toEqual(['a | b', 'c']);
  });

  it('are described with their pages and stacks, and say what is left out', () => {
    const [group] = merged(allOf(...Array.from({ length: 7 }, (_, at) => line({ path: `/${at}` }))));
    const text = group === undefined ? '' : described(group);
    expect(text).toContain('abc  at least 7×  TypeError: post <number>');
    expect(text).toContain('pages (7)');
    expect(text).toContain('and 2 more');
    expect(text).toContain('7× a\n       b');
  });
});
