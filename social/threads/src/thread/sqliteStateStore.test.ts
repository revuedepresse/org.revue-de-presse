import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { customStateStore } from './customStateStore.ts';
import { publishThread } from './publishThread.ts';
import type { StateStore } from './stateStore.ts';
import { defaultStateStore, stateStoreFor } from './stateStores.ts';
import { sqliteStateStore } from './sqliteStateStore.ts';
import { ThreadStateError } from './threadState.ts';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'state-store-'));
});

afterEach(() => rm(dir, { recursive: true, force: true }));

// Each adapter gets its own path: the custom JSON file and the sqlite database
// never share one.
function paths(): Record<'custom' | 'sqlite', string> {
  return { custom: join(dir, 'custom-state.json'), sqlite: join(dir, 'sqlite-state.db') };
}

// Runs one scenario against both adapters, each on its own path, and answers
// both outcomes for comparison.
async function both(
  scenario: (store: StateStore, path: string) => Promise<unknown>,
): Promise<{ custom: unknown; sqlite: unknown }> {
  const paths_ = paths();
  return {
    custom: await scenario(customStateStore, paths_.custom),
    sqlite: await scenario(sqliteStateStore, paths_.sqlite),
  };
}

const failure = (err: unknown): unknown => err;

describe('the state store composition root', () => {
  it('defaults to the custom adapter', async () => {
    expect(defaultStateStore).toBe(customStateStore);
    expect(await stateStoreFor()).toBe(customStateStore);
    expect(await stateStoreFor('custom')).toBe(customStateStore);
  });

  it('selects the sqlite adapter', async () => {
    expect(await stateStoreFor('sqlite')).toBe(sqliteStateStore);
  });
});

describe('sqlite adapter parity with the custom adapter', () => {
  it('reads a missing path as no record', async () => {
    const { custom, sqlite } = await both((store, path) => store.readThreadRecord(path, '2001-02-03', 'fr'));

    expect(custom).toBeNull();
    expect(sqlite).toBeNull();
  });

  it('does not create a missing database on read', async () => {
    const path = join(dir, 'missing.db');
    await expect(sqliteStateStore.readThreadRecord(path, '2001-02-03', 'fr')).resolves.toBeNull();
    expect(existsSync(path)).toBe(false);
  });

  it('remembers a container, its post, and the completion', async () => {
    const { custom, sqlite } = await both(async (store, path) => {
      await store.rememberContainer(path, '2001-02-03', 'fr', 0, 'c0');
      await store.rememberPost(path, '2001-02-03', 'fr', 0, 'p0');
      const before = await store.readThreadRecord(path, '2001-02-03', 'fr');
      await store.rememberCompletion(path, '2001-02-03', 'fr');
      const after = await store.readThreadRecord(path, '2001-02-03', 'fr');
      return { before, after };
    });

    const expected = {
      date: '2001-02-03',
      list: 'fr',
      entries: [{ index: 0, containerId: 'c0', postId: 'p0' }],
    };
    // Before completion both sides hold the same record, completedAt still null.
    expect((custom as { before: unknown }).before).toEqual({ ...expected, completedAt: null });
    expect((sqlite as { before: unknown }).before).toEqual({ ...expected, completedAt: null });
    // After completion both sides set a fresh timestamp.
    expect((custom as { after: unknown }).after).toEqual({ ...expected, completedAt: expect.any(String) });
    expect((sqlite as { after: unknown }).after).toEqual({ ...expected, completedAt: expect.any(String) });
  });

  it('keeps one record per day and list, entries in order', async () => {
    const { custom, sqlite } = await both(async (store, path) => {
      await store.rememberContainer(path, '2001-02-03', 'fr', 0, 'fr-3');
      await store.rememberContainer(path, '2001-02-03', 'us', 0, 'us-3');
      await store.rememberContainer(path, '2001-02-04', 'fr', 0, 'fr-4');
      await store.rememberContainer(path, '2001-02-03', 'fr', 1, 'fr-3-reply');
      return {
        fr3: await store.readThreadRecord(path, '2001-02-03', 'fr'),
        us3: await store.readThreadRecord(path, '2001-02-03', 'us'),
        fr4: await store.readThreadRecord(path, '2001-02-04', 'fr'),
        missing: await store.readThreadRecord(path, '2001-02-05', 'fr'),
      };
    });

    expect(sqlite).toEqual(custom);
    expect(custom).toMatchObject({
      fr3: { entries: [{ index: 0, containerId: 'fr-3' }, { index: 1, containerId: 'fr-3-reply' }] },
      us3: { entries: [{ index: 0, containerId: 'us-3' }] },
      fr4: { entries: [{ index: 0, containerId: 'fr-4' }] },
      missing: null,
    });
  });

  it('never replaces a remembered container', async () => {
    const { custom, sqlite } = await both(async (store, path) => {
      await store.rememberContainer(path, '2001-02-03', 'fr', 0, 'c0');
      const error = await store.rememberContainer(path, '2001-02-03', 'fr', 0, 'other').then(() => null, failure);
      const record = await store.readThreadRecord(path, '2001-02-03', 'fr');
      return { error, record };
    });

    expect(custom).toMatchObject({ error: expect.any(ThreadStateError) });
    expect(sqlite).toMatchObject({ error: expect.any(ThreadStateError) });
    expect((sqlite as { error: Error }).error.message).toBe((custom as { error: Error }).error.message);
    expect((sqlite as { record: unknown }).record).toEqual((custom as { record: unknown }).record);
    expect((custom as { record: { entries: { containerId: string }[] } }).record.entries[0]?.containerId).toBe('c0');
  });

  it('refuses a post id for a container it does not know', async () => {
    const { custom, sqlite } = await both((store, path) =>
      store.rememberPost(path, '2001-02-03', 'fr', 0, 'p0').then(() => null, failure));

    expect(custom).toBeInstanceOf(ThreadStateError);
    expect(sqlite).toBeInstanceOf(ThreadStateError);
    expect((sqlite as Error).message).toBe((custom as Error).message);
  });

  it.each(['not json', '{"threads":', '{}'])('refuses to read %j as an empty history', async (content) => {
    const { custom, sqlite } = await both(async (store, path) => {
      await writeFile(path, content);
      return store.readThreadRecord(path, '2001-02-03', 'fr').then(() => null, failure);
    });

    expect(custom).toBeInstanceOf(ThreadStateError);
    expect(sqlite).toBeInstanceOf(ThreadStateError);
  });

  it('refuses a zero-byte sqlite file instead of treating it as empty', async () => {
    const customPath = join(dir, 'empty.json');
    const sqlitePath = join(dir, 'empty.db');
    await writeFile(customPath, '');
    await writeFile(sqlitePath, '');

    await expect(customStateStore.readThreadRecord(customPath, '2001-02-03', 'fr'))
      .rejects.toBeInstanceOf(ThreadStateError);
    await expect(sqliteStateStore.readThreadRecord(sqlitePath, '2001-02-03', 'fr'))
      .rejects.toBeInstanceOf(ThreadStateError);
    await expect(sqliteStateStore.rememberContainer(sqlitePath, '2001-02-03', 'fr', 0, 'c0'))
      .rejects.toBeInstanceOf(ThreadStateError);
  });

  it('initializes a missing database through a temporary file', async () => {
    const path = join(dir, 'new.db');
    const temporary = `${path}.tmp`;
    await writeFile(temporary, 'stale temporary contents');

    await sqliteStateStore.rememberContainer(path, '2001-02-03', 'fr', 0, 'c0');

    expect(existsSync(temporary)).toBe(false);
    expect(await sqliteStateStore.readThreadRecord(path, '2001-02-03', 'fr')).toMatchObject({
      entries: [{ index: 0, containerId: 'c0', postId: null }],
    });
  });

  it('refuses the other adapter\'s format at a shared path', async () => {
    const jsonPath = join(dir, 'shared-json.state');
    await customStateStore.rememberContainer(jsonPath, '2001-02-03', 'fr', 0, 'c0');
    await expect(sqliteStateStore.readThreadRecord(jsonPath, '2001-02-03', 'fr'))
      .rejects.toBeInstanceOf(ThreadStateError);

    const sqlitePath = join(dir, 'shared-sqlite.state');
    await sqliteStateStore.rememberContainer(sqlitePath, '2001-02-03', 'fr', 0, 'c0');
    await expect(customStateStore.readThreadRecord(sqlitePath, '2001-02-03', 'fr'))
      .rejects.toBeInstanceOf(ThreadStateError);
  });
});

describe('publishThread through an injected sqlite store', () => {
  it('records the publish in the sqlite store', async () => {
    const path = join(dir, 'publish-state.db');
    const postIds = await publishThread([{ text: 'hello', topicTag: 'Tag' }], {
      statePath: path,
      date: '2001-02-03',
      list: 'fr',
      userId: 'user',
      accessToken: 'token',
      createVideoContainer: async () => 'c0',
      createTextContainer: async () => 'c0',
      waitForContainer: async ({ containerId }) => ({ id: containerId, status: 'FINISHED' as const }),
      publishContainer: async () => 'p0',
      stateStore: sqliteStateStore,
    });

    expect(postIds).toEqual(['p0']);
    expect(await sqliteStateStore.readThreadRecord(path, '2001-02-03', 'fr')).toMatchObject({
      entries: [{ index: 0, containerId: 'c0', postId: 'p0' }],
      completedAt: expect.any(String),
    });
  });
});
