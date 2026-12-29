import { mkdtemp, readFile, readdir, rm, stat, utimes, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const control = vi.hoisted(() => ({ refuseNextRename: false }));
const renames: Array<{ from: string; to: string; fromBytes: string | null; toBefore: string | null }> = [];

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return {
    ...actual,
    rename: vi.fn(async (from: string, to: string) => {
      if (control.refuseNextRename) {
        control.refuseNextRename = false;
        throw new Error('rename refused');
      }
      const fromBytes = await actual.readFile(from, 'utf8').catch(() => null);
      const toBefore = await actual.readFile(to, 'utf8').catch(() => null);
      renames.push({ from, to, fromBytes, toBefore });
      return actual.rename(from, to);
    }),
  };
});

import {
  stagedNameFor,
  stagedUrlFor,
  stageVideo,
  StagingError,
  sweepStaged,
} from './stage.ts';

const BASE = 'https://example.test/media';
const DATE = '2026-12-29';
const LIST = 'fr' as const;

let work: string;
let mediaDir: string;
let source: string;

beforeEach(async () => {
  work = await mkdtemp(join(tmpdir(), 'stage-test-'));
  mediaDir = join(work, 'served');
  source = join(work, 'render.mp4');
  renames.length = 0;
  control.refuseNextRename = false;
});

afterEach(async () => {
  await rm(work, { recursive: true, force: true });
});

describe('stageVideo', () => {
  it('writes to a temporary name and renames into place', async () => {
    await writeFile(source, 'video-bytes-v1');

    const { path } = await stageVideo(source, mediaDir, DATE, LIST);

    expect(renames).toHaveLength(1);
    const [rename] = renames;
    expect(rename.to).toBe(path);
    expect(rename.from).not.toBe(path);
    expect(rename.from.startsWith(mediaDir)).toBe(true);
    // At the instant the served name changes, the temporary file already holds the whole video.
    expect(rename.fromBytes).toBe('video-bytes-v1');
    expect(rename.toBefore).toBeNull();
    expect(await readFile(path, 'utf8')).toBe('video-bytes-v1');
    expect(await readdir(mediaDir)).toEqual([stagedNameFor(DATE, LIST)]);
  });

  it('does nothing when the same bytes are already staged', async () => {
    await writeFile(source, 'same-bytes');
    await stageVideo(source, mediaDir, DATE, LIST);
    renames.length = 0;

    const result = await stageVideo(source, mediaDir, DATE, LIST);

    expect(result.staged).toBe(false);
    expect(renames).toHaveLength(0);
  });

  it('restages when the bytes differ', async () => {
    await writeFile(source, 'first-render');
    await stageVideo(source, mediaDir, DATE, LIST);
    await writeFile(source, 'second-render');

    const result = await stageVideo(source, mediaDir, DATE, LIST);

    expect(result.staged).toBe(true);
    expect(await readFile(result.path, 'utf8')).toBe('second-render');
  });

  it('restages when the bytes differ at the same length', async () => {
    await writeFile(source, 'render-AAAA');
    await stageVideo(source, mediaDir, DATE, LIST);
    await writeFile(source, 'render-BBBB');

    const result = await stageVideo(source, mediaDir, DATE, LIST);

    expect(result.staged).toBe(true);
    expect(await readFile(result.path, 'utf8')).toBe('render-BBBB');
  });

  it('does nothing when only the staged file mtime changed', async () => {
    await writeFile(source, 'same-bytes');
    const { path } = await stageVideo(source, mediaDir, DATE, LIST);
    const later = new Date('2030-01-01T00:00:00Z');
    await utimes(path, later, later);

    const result = await stageVideo(source, mediaDir, DATE, LIST);

    expect(result.staged).toBe(false);
  });

  it('removes its temporary file when the rename fails', async () => {
    await writeFile(source, 'render');
    control.refuseNextRename = true;

    await expect(stageVideo(source, mediaDir, DATE, LIST)).rejects.toThrow('rename refused');

    expect(await readdir(mediaDir)).toEqual([]);
  });

  it('throws StagingError when the render it was given is not there', async () => {
    await expect(stageVideo(join(work, 'missing.mp4'), mediaDir, DATE, LIST))
      .rejects.toBeInstanceOf(StagingError);
  });
});

describe('stagedNameFor and stagedUrlFor', () => {
  it('names the file for the day and the list', () => {
    expect(stagedNameFor(DATE, 'fr')).toBe(stagedNameFor(DATE, 'fr'));
    expect(stagedNameFor(DATE, 'fr')).not.toBe(stagedNameFor(DATE, 'us'));
    expect(stagedNameFor(DATE, 'fr')).not.toBe(stagedNameFor('2026-12-30', 'fr'));
    expect(stagedNameFor(DATE, 'fr')).toMatch(/\.mp4$/);
  });

  it('builds the public URL from the base and the name', () => {
    expect(stagedUrlFor(BASE, DATE, LIST)).toBe(`${BASE}/${stagedNameFor(DATE, LIST)}`);
    expect(stagedUrlFor(`${BASE}/`, DATE, LIST)).toBe(stagedUrlFor(BASE, DATE, LIST));
  });
});

describe('sweepStaged', () => {
  const now = new Date('2026-12-29T06:00:00Z');
  const longAgo = new Date('2001-01-01T00:00:00Z');
  const justNow = new Date('2026-12-29T05:00:00Z');

  it('sweeps files older than the window and keeps the rest', async () => {
    await mkdir(mediaDir, { recursive: true });
    const old = join(mediaDir, 'fr-2026-12-01.mp4');
    const recent = join(mediaDir, 'fr-2026-12-28.mp4');
    await writeFile(old, 'old');
    await writeFile(recent, 'recent');
    await utimes(old, justNow, justNow);
    await utimes(recent, longAgo, longAgo);

    const removed = await sweepStaged(mediaDir, 3, now);

    expect(removed).toEqual([old]);
    expect(await readdir(mediaDir)).toEqual(['fr-2026-12-28.mp4']);
    await expect(stat(recent)).resolves.toBeDefined();
  });

  it('sweeps stale temporary files left by a crashed run, by the same day rule', async () => {
    await mkdir(mediaDir, { recursive: true });
    const stale = join(mediaDir, '.us-2026-12-01.mp4.4242.0123456789ab.tmp');
    const fresh = join(mediaDir, '.us-2026-12-28.mp4.4243.ba9876543210.tmp');
    await writeFile(stale, 'partial');
    await writeFile(fresh, 'partial');

    const removed = await sweepStaged(mediaDir, 3, now);

    expect(removed).toEqual([stale]);
    expect(await readdir(mediaDir)).toEqual(['.us-2026-12-28.mp4.4243.ba9876543210.tmp']);
  });

  it('leaves a file whose name does not match its pattern untouched', async () => {
    await mkdir(mediaDir, { recursive: true });
    const strangers = [
      'holiday-2001-01-01.mp4', // unknown list
      'fr-2001-01-01.mp4.bak', // not the staged shape
      'fr-2001-13-45.mp4', // not a date
      'notes.txt',
      'fr-2001-01-01.mp4.old.tmp', // temporary shape without a pid and suffix
    ];
    for (const name of strangers) await writeFile(join(mediaDir, name), 'not mine');
    await mkdir(join(mediaDir, 'fr-2001-01-02.mp4')); // a directory with one of our names

    const removed = await sweepStaged(mediaDir, 3, now);

    expect(removed).toEqual([]);
    expect((await readdir(mediaDir)).sort()).toEqual(
      [...strangers, 'fr-2001-01-02.mp4'].sort(),
    );
  });

  it('leaves a date that only rolls over into another day untouched', async () => {
    await mkdir(mediaDir, { recursive: true });
    const rolled = join(mediaDir, 'fr-2001-02-30.mp4'); // Date.parse reads this as March 2
    await writeFile(rolled, 'not mine');

    const removed = await sweepStaged(mediaDir, 3, now);

    expect(removed).toEqual([]);
    await expect(stat(rolled)).resolves.toBeDefined();
  });

  it('returns an empty list when the directory does not exist', async () => {
    await expect(sweepStaged(join(work, 'absent'), 3, now)).resolves.toEqual([]);
  });
});
