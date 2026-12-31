import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { createEvent } from 'h3';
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
    const request = new IncomingMessage(new Socket());
    holdForTheBuild(createEvent(request, new ServerResponse(request)));

    expect(headers['netlify-cdn-cache-control']).toBe('public, durable, s-maxage=31536000');
    expect(headers['cache-control']).toContain('max-age=3600,');
  });
});
