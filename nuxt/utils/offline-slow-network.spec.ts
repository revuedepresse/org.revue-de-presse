import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, '../public/sw.js'), 'utf8');

type Internals = {
  fromNetwork: (request: unknown, store: string, navigating: boolean) => Promise<unknown>;
};

// The worker is a script, not a module: run it with the globals it expects and
// hand back the function under test, so this asserts what it does rather than
// what it says.
function load(globals: Record<string, unknown>): Internals {
  const names = Object.keys(globals);
  const make = new Function(
    ...names,
    `${source}\nreturn { fromNetwork, planFor, fromStore };`,
  ) as (...args: unknown[]) => Internals;

  return make(...names.map((name) => globals[name]));
}

const answer = (body: string) => ({ ok: true, body, clone: () => ({ body }) });

function harness({ slowBy, kept }: { slowBy: number; kept?: unknown }) {
  const store = { put: vi.fn() };
  const globals = {
    self: {
      location: { href: 'https://example.test/sw.js?build=abc' },
      addEventListener: () => {},
      clients: { claim: () => Promise.resolve() },
      skipWaiting: () => {},
    },
    fetch: vi.fn(
      () => new Promise((resolve) => setTimeout(() => resolve(answer('from the network')), slowBy)),
    ),
    caches: {
      open: () => Promise.resolve(store),
      match: () => Promise.resolve(kept),
      keys: () => Promise.resolve([]),
      delete: () => Promise.resolve(true),
    },
    Response: { error: () => ({ ok: false, type: 'error', body: 'Response.error()' }) },
  };

  return { ...load(globals), store, fetch: globals.fetch };
}

describe('a day that answers slowly is not a day that failed', () => {
  it('waits for the network when it has nothing kept to offer instead', async () => {
    vi.useFakeTimers();
    try {
      const { fromNetwork, store } = harness({ slowBy: 9000 });
      const asked = fromNetwork({ url: 'https://example.test/api/highlights' }, 'rdp-pages', false);

      await vi.advanceTimersByTimeAsync(9000);

      expect(await asked).toMatchObject({ ok: true, body: 'from the network' });
      // and it is kept under the request, so the next reader of that day
      // does not wait the same nine seconds.
      expect(store.put).toHaveBeenCalledWith(
        { url: 'https://example.test/api/highlights' },
        { body: 'from the network' },
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('answers from what it kept rather than wait, when it has something', async () => {
    vi.useFakeTimers();
    try {
      const { fromNetwork } = harness({ slowBy: 9000, kept: { ok: true, body: 'kept earlier' } });
      const asked = fromNetwork({ url: 'https://example.test/api/highlights' }, 'rdp-pages', false);

      await vi.advanceTimersByTimeAsync(5000);

      expect(await asked).toMatchObject({ body: 'kept earlier' });
    } finally {
      vi.useRealTimers();
    }
  });
});
