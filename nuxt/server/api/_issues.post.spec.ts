import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOST_LOGGED, MOST_REPORTED } from '../../utils/issue-report';
import { handingNothing, refusing, serverGlobals } from '../../test/nitro';

let log = '';
let headers: Record<string, string> = {};
let body: unknown;
let collector = '';
const written = vi.hoisted(() => ({ error: vi.fn(), warn: vi.fn() }));

vi.mock('../utils/logger', () => ({ logger: written }));

const report = async (): Promise<unknown> =>
  handingNothing((await import('./_issues.post')).default);

beforeEach(() => {
  vi.resetModules();
  log = join(mkdtempSync(join(tmpdir(), 'issues-')), 'log');
  headers = { 'sec-fetch-site': 'same-origin', 'content-length': '200' };
  body = { kind: 'error', message: 'x', at: 'now', page: '/', agent: 'a', viewport: '1×1' };
  vi.stubGlobal('defineEventHandler', (handler: unknown) => handler);
  collector = '';
  vi.stubGlobal('useRuntimeConfig', () => ({ issueLog: log, public: { issueCollector: collector } }));
  vi.stubGlobal('createError', (e: { statusCode?: number; statusMessage?: string }) =>
    refusing(e.statusMessage ?? 'err', e.statusCode));
  vi.stubGlobal('getHeader', (_event: unknown, name: string) => headers[name]);
  vi.stubGlobal('readBody', async () => body);
  vi.stubGlobal('setResponseStatus', () => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  expect(serverGlobals.getQuery).toBeUndefined();
});

describe('a report a page sends', () => {
  it('is written down on a line of its own', async () => {
    await report();
    expect(JSON.parse(readFileSync(log, 'utf8'))).toMatchObject({ kind: 'error', message: 'x' });
  });

  it('is written with what a report holds and nothing else, each cut to length', async () => {
    body = { kind: 'error', message: 'm'.repeat(9000), page: { a: 1 }, planted: 'y'.repeat(100) };
    await report();
    const written = JSON.parse(readFileSync(log, 'utf8'));
    expect(written.planted).toBeUndefined();
    expect(written.message).toHaveLength(2000);
    expect(written.page).toBe('');
  });

  it.each([
    ['no length', {}, 411],
    ['too great a length', { 'content-length': String(MOST_REPORTED + 1) }, 413],
    ['another site', { 'sec-fetch-site': 'cross-site', 'content-length': '10' }, 403],
  ])('is refused with %s', async (_name, sent, statusCode) => {
    headers = { 'sec-fetch-site': 'same-origin', ...sent };
    await expect(report()).rejects.toMatchObject({ statusCode });
    expect(existsSync(log)).toBe(false);
  });

  it('is refused when it is no report', async () => {
    body = ['kind'];
    await expect(report()).rejects.toMatchObject({ statusCode: 400 });
    body = { kind: 'other', message: 'x' };
    await expect(report()).rejects.toMatchObject({ statusCode: 400 });
  });

  it('is refused once the log is full', async () => {
    writeFileSync(log, Buffer.alloc(MOST_LOGGED));
    await expect(report()).rejects.toMatchObject({ statusCode: 507 });
  });
});

describe('a fault a reader met', () => {
  beforeEach(() => {
    log = '';
    collector = 'readers';
    written.error.mockClear();
    written.warn.mockClear();
    vi.stubGlobal('$fetch', vi.fn());
    headers = {
      'sec-fetch-site': 'same-origin',
      'content-length': '200',
      'content-type': 'application/json',
      host: 'example.org',
    };
    body = { kind: 'error', message: 'x', page: 'https://example.org/live?q=1', agent: 'a', viewport: '1×1', planted: 1 };
  });

  it('is kept in the server’s log, and asks nothing of the API', async () => {
    await report();
    expect(written.error.mock.calls).toEqual([
      [{ pageError: { fingerprint: expect.stringMatching(/^[0-9a-f]{12}$/), kind: 'error', message: 'x', path: '/live', agent: 'a', viewport: '1×1' } }, 'page error'],
    ]);
    expect($fetch).not.toHaveBeenCalled();
  });

  it('is kept three times a minute, whatever number it holds', async () => {
    for (let at = 0; at < 10; at += 1) {
      body = { kind: 'error', message: `post ${at}`, page: 'https://example.org/', agent: 'a', viewport: '1×1' };
      await report().catch(() => undefined);
    }
    expect(written.error).toHaveBeenCalledTimes(3);
    expect(new Set(written.error.mock.calls.map(([said]) => said.pageError.fingerprint)).size).toBe(1);
  });

  it('is kept thirty times a minute in all, and the limit is said once', async () => {
    let asked = 0;
    vi.stubGlobal('readBody', async () => {
      asked += 1;
      return { kind: 'error', message: 'z'.repeat(asked), page: 'https://example.org/', agent: 'a', viewport: '1×1' };
    });
    const sent = await Promise.allSettled(Array.from({ length: 200 }, () => report()));
    expect(sent.filter(({ status }) => status === 'fulfilled')).toHaveLength(30);
    expect(written.error).toHaveBeenCalledTimes(30);
    expect(written.warn).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['another site', { 'sec-fetch-site': 'cross-site' }, 403],
    ['a form', { 'content-type': 'text/plain' }, 415],
    ['too great a length', { 'content-length': String(MOST_REPORTED + 1) }, 413],
  ])('is refused from %s', async (_name, sent, statusCode) => {
    headers = { ...headers, ...sent };
    await expect(report()).rejects.toMatchObject({ statusCode });
    expect(written.error).not.toHaveBeenCalled();
  });

  it('is refused where nobody asked for reports', async () => {
    collector = '';
    await expect(report()).rejects.toMatchObject({ statusCode: 404 });
  });
});
