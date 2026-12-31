import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createLogger } from '../src/logger.ts';

const logged = (err: unknown): { text: string; err: Record<string, unknown> } => {
  let text = '';
  const destination = new Writable({
    write(chunk, _encoding, done) {
      text += String(chunk);
      done();
    },
  });
  createLogger({ level: 'info', pretty: false, destination }).error({ err }, 'failed');

  return { text, err: (JSON.parse(text) as { err: Record<string, unknown> }).err };
};

// The shape axios gives a refused token exchange.
const refusedExchange = (): Error => Object.assign(
  new Error('Request failed with status code 401'),
  {
    name: 'AxiosError',
    code: 'ERR_BAD_REQUEST',
    status: 401,
    config: {
      data: 'grant_type=refresh_token&refresh_token=REFRESH&client_id=ID&client_secret=SECRET',
      headers: { Authorization: 'Bearer ACCESS' },
    },
    request: { body: 'client_secret=SECRET' },
    response: { status: 401, data: { access_token: 'ACCESS' } },
  },
);

describe('an error written to the log', () => {
  it('carries nothing of the request that failed', () => {
    const { text } = logged(refusedExchange());

    expect(text).not.toMatch(/SECRET|REFRESH|ACCESS/);
  });

  it('still says what failed, and how', () => {
    const { err } = logged(refusedExchange());

    expect(err).toMatchObject({
      message: 'Request failed with status code 401',
      code: 'ERR_BAD_REQUEST',
      status: 401,
    });
    expect(err.stack).toContain('Request failed with status code 401');
  });

  it('keeps the plain fields our own errors add', () => {
    const { err } = logged(Object.assign(new Error('no'), { statusCode: 502, fields: ['caption'] }));

    expect(err).toMatchObject({ statusCode: 502, fields: ['caption'] });
  });

  it('drops a cause that is a response rather than an error', () => {
    const cause = { config: { headers: { Authorization: 'Bearer ACCESS' } } };
    const { text } = logged(Object.assign(new Error('no createdEntityId'), { cause }));

    expect(text).not.toContain('ACCESS');
  });

  it('holds for the errors an error carries', () => {
    const nested = Object.assign(new Error('outer'), { inner: refusedExchange() });

    expect(logged(nested).text).not.toMatch(/SECRET|REFRESH|ACCESS/);
    expect(logged(new AggregateError([refusedExchange()], 'all')).text).not.toMatch(/SECRET|REFRESH|ACCESS/);
    expect(logged(new Error('outer', { cause: refusedExchange() })).text).not.toMatch(/SECRET|REFRESH|ACCESS/);
  });

  it.each([
    ['a query string', 'GET https://host/me?fields=id&access_token=ACCESS failed'],
    ['a JSON body', 'refused {"client_secret":"SECRET","error":"invalid"}'],
    ['a header', 'sent Authorization: Bearer ACCESS'],
  ])('masks a credential quoted by the message in %s', (_where, message) => {
    const { text, err } = logged(new Error(message));

    expect(text).not.toMatch(/SECRET|ACCESS/);
    expect(err.message).toContain('[redacted]');
  });

  it('masks a field named after a credential', () => {
    const { text } = logged(Object.assign(new Error('no'), { refresh_token: 'REFRESH', accessToken: 'ACCESS' }));

    expect(text).not.toMatch(/REFRESH|ACCESS/);
  });
});
