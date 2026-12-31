import { createServer, type AddressInfo } from 'node:net';
import { request } from 'node:http';
import { describe, expect, it } from 'vitest';
import { listenForCallback } from '../src/callbackListener.ts';

const freePort = (): Promise<number> =>
  new Promise((done) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => done(port));
    });
  });

const ask = (port: number, path: string, headers: Record<string, string> = {}): Promise<number> =>
  new Promise((done, failed) => {
    request({ host: '127.0.0.1', port, path, headers }, (res) => {
      res.resume();
      res.on('end', () => done(res.statusCode ?? 0));
    }).on('error', failed).end();
  });

describe('the listener waiting for the authorization to come back', () => {
  it('keeps waiting past requests that are not the answer', async () => {
    const port = await freePort();
    const waiting = listenForCallback(new URL(`http://127.0.0.1:${port}/callback`), port);

    expect(await ask(port, '/favicon.ico')).toBe(404);
    expect(await ask(port, '/callback')).toBe(400);
    expect(await ask(port, '/callback?code=abc')).toBe(400);
    expect(await ask(port, '//')).toBeGreaterThanOrEqual(400);
    expect(await ask(port, '/callback', { host: 'a b' })).toBeGreaterThanOrEqual(400);
    expect(await ask(port, '/callback?code=abc&state=xyz')).toBe(200);

    expect((await waiting).get('code')).toBe('abc');
  });

  it('hands over a refusal, which is an answer too', async () => {
    const port = await freePort();
    const waiting = listenForCallback(new URL(`http://127.0.0.1:${port}/callback`), port);
    expect(await ask(port, '/callback?error=access_denied&state=xyz')).toBe(200);
    expect((await waiting).get('error')).toBe('access_denied');
  });
});
