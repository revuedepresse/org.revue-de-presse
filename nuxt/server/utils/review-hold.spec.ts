import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { serverGlobals, type StubEvent } from '../../test/nitro';
import { holdForTheBuild } from './review-hold';

const headers: Record<string, string> = {};

beforeEach(() => {
  serverGlobals.setResponseHeader = (_event: StubEvent, name: string, value: string) => {
    headers[name] = value;
  };
});

afterEach(() => {
  delete serverGlobals.setResponseHeader;
});

describe('an answer read from the build’s own files', () => {
  it('is shared by every edge server until the next deploy, and an hour old at most in a browser', () => {
    holdForTheBuild({} as Parameters<typeof holdForTheBuild>[0]);

    expect(headers['netlify-cdn-cache-control']).toBe('public, durable, s-maxage=31536000');
    expect(headers['cache-control']).toContain('max-age=3600,');
  });
});
