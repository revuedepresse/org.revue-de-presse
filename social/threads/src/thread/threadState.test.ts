import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  readThreadRecord,
  rememberCompletion,
  rememberContainer,
  rememberPost,
  ThreadStateError,
} from './threadState.ts';

const renames = vi.hoisted(() => [] as { from: string; to: string; incoming: string; current: string | null }[]);

vi.mock('node:fs/promises', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs/promises')>();

  return {
    ...fs,
    rename: async (from: string, to: string) => {
      renames.push({
        from,
        to,
        incoming: await fs.readFile(from, 'utf8'),
        current: await fs.readFile(to, 'utf8').catch(() => null),
      });
      await fs.rename(from, to);
    },
  };
});

let dir: string;
let path: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'thread-state-'));
  path = join(dir, 'state.json');
  renames.length = 0;
});

afterEach(() => rm(dir, { recursive: true, force: true }));

describe('threadState', () => {
  it('remembers a container before its publish', async () => {
    await expect(readThreadRecord(path, '2001-02-03', 'fr')).resolves.toBeNull();

    await rememberContainer(path, '2001-02-03', 'fr', 0, 'c0');
    expect((await readThreadRecord(path, '2001-02-03', 'fr'))?.entries)
      .toEqual([{ index: 0, containerId: 'c0', postId: null }]);

    await rememberPost(path, '2001-02-03', 'fr', 0, 'p0');
    expect((await readThreadRecord(path, '2001-02-03', 'fr'))?.entries)
      .toEqual([{ index: 0, containerId: 'c0', postId: 'p0' }]);
  });

  it('reports a day and list already complete', async () => {
    await rememberContainer(path, '2001-02-03', 'fr', 0, 'c0');
    await rememberPost(path, '2001-02-03', 'fr', 0, 'p0');
    expect((await readThreadRecord(path, '2001-02-03', 'fr'))?.completedAt).toBeNull();

    await rememberCompletion(path, '2001-02-03', 'fr');

    expect((await readThreadRecord(path, '2001-02-03', 'fr'))?.completedAt).toEqual(expect.any(String));
  });

  it('keeps one record per day and list', async () => {
    await rememberContainer(path, '2001-02-03', 'fr', 0, 'fr-3');
    await rememberContainer(path, '2001-02-03', 'us', 0, 'us-3');
    await rememberContainer(path, '2001-02-04', 'fr', 0, 'fr-4');
    await rememberContainer(path, '2001-02-03', 'fr', 1, 'fr-3-reply');

    const ids = async (date: string, list: 'fr' | 'us') =>
      (await readThreadRecord(path, date, list))?.entries.map((entry) => entry.containerId);

    await expect(ids('2001-02-03', 'fr')).resolves.toEqual(['fr-3', 'fr-3-reply']);
    await expect(ids('2001-02-03', 'us')).resolves.toEqual(['us-3']);
    await expect(ids('2001-02-04', 'fr')).resolves.toEqual(['fr-4']);
    expect(JSON.parse(await readFile(path, 'utf8')).threads).toHaveLength(3);
  });

  it('writes through a temporary name', async () => {
    await rememberContainer(path, '2001-02-03', 'fr', 0, 'c0');
    await rememberPost(path, '2001-02-03', 'fr', 0, 'p0');

    expect(renames.map(({ from, to }) => [from, to])).toEqual([[`${path}.tmp`, path], [`${path}.tmp`, path]]);
    expect(renames[0]?.current).toBeNull();
    expect(JSON.parse(renames[1]!.current!).threads[0].entries[0].postId).toBeNull();
    expect(JSON.parse(renames[1]!.incoming).threads[0].entries[0].postId).toBe('p0');
    await expect(readdir(dir)).resolves.toEqual(['state.json']);
  });

  it('never replaces a remembered container', async () => {
    await rememberContainer(path, '2001-02-03', 'fr', 0, 'c0');

    await expect(rememberContainer(path, '2001-02-03', 'fr', 0, 'other')).rejects.toBeInstanceOf(ThreadStateError);
    expect((await readThreadRecord(path, '2001-02-03', 'fr'))?.entries[0]?.containerId).toBe('c0');
  });

  it('refuses a post id for a container it does not know', async () => {
    await expect(rememberPost(path, '2001-02-03', 'fr', 0, 'p0')).rejects.toBeInstanceOf(ThreadStateError);
  });

  it.each(['', '{"threads":', '{}', '{"version":1,"threads":[{"date":"2001-02-03"}]}'])(
    'refuses to read %j as an empty history',
    async (content) => {
      await writeFile(path, content);

      await expect(readThreadRecord(path, '2001-02-03', 'fr')).rejects.toBeInstanceOf(ThreadStateError);
    },
  );
});
