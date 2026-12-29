import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Highlight } from '../src/revueDePresseClient.ts';
import {
  buildSidecar,
  PUBLISHER_LISTS,
  type PublisherList,
  readSidecarFile,
  SidecarError,
  sidecarPathFor,
  writeSidecarFile,
} from '../src/sidecar.ts';

const context = { date: '2026-12-28', list: 'fr' as const, ranking: 'reposts' };

function highlight(screenName: string): Highlight {
  return {
    screenName,
    publicationId: `id-${screenName}`,
    url: `https://bsky.app/profile/${screenName}/post/1`,
    text: `headline from ${screenName}`,
    date: '2026-12-28T08:00:00+00:00',
  };
}

function entry(rank: number, screenName: string) {
  return { rank, ...highlight(screenName) };
}

describe('buildSidecar', () => {
  it('pairs each photographed handle with the ranked publication of the same position', () => {
    const sidecar = buildSidecar(['a.fr', 'b.fr'], [highlight('a.fr'), highlight('b.fr')], context);

    expect(sidecar.photographed).toEqual([entry(1, 'a.fr'), entry(2, 'b.fr')]);
  });

  it('keeps the pan order, not the ranked order', () => {
    const sidecar = buildSidecar(['a.fr', 'b.fr'], [highlight('b.fr'), highlight('a.fr')], context);

    expect(sidecar.photographed).toEqual([entry(1, 'a.fr'), entry(2, 'b.fr')]);
  });

  it('records only as many publications as were photographed', () => {
    const ranked = Array.from({ length: 10 }, (_, index) => highlight(`${index}.fr`));

    const sidecar = buildSidecar(['0.fr', '1.fr'], ranked, context);

    expect(sidecar.photographed.map((p) => p.screenName)).toEqual(['0.fr', '1.fr']);
  });

  it('throws SidecarError when a photographed handle has no ranked publication', () => {
    const build = () => buildSidecar(['a.fr', 'c.fr'], [highlight('a.fr')], context);

    expect(build).toThrow(SidecarError);
    expect(build).toThrow(/c\.fr/);
  });

  it('carries the day, the list and the ranking it agreed with', () => {
    expect(buildSidecar([], [], context)).toEqual({ version: 1, ...context, photographed: [] });
  });
});

describe('writeSidecarFile / readSidecarFile', () => {
  const sidecar = buildSidecar(['a.fr'], [highlight('a.fr')], context);
  let outDir: string;

  beforeEach(async () => {
    outDir = await mkdtemp(join(tmpdir(), 'sidecar-'));
  });

  afterEach(async () => {
    await rm(outDir, { recursive: true, force: true });
  });

  async function onDisk(content: string): Promise<string> {
    const path = join(outDir, 'other.json');
    await writeFile(path, content);
    return path;
  }

  it('round-trips a sidecar through the file it names', async () => {
    const path = await writeSidecarFile(outDir, '2026-12-28', sidecar);

    expect(await readSidecarFile(path)).toEqual(sidecar);
  });

  it('leaves only the finished file behind, written twice over', async () => {
    await writeSidecarFile(outDir, '2026-12-28', sidecar);
    await writeSidecarFile(outDir, '2026-12-28', sidecar);

    expect(await readdir(outDir)).toEqual(['2026-12-28.photographed.json']);
  });

  it('names the file <fileBase>.photographed.json beside the render', () => {
    expect(sidecarPathFor('/renders', '2026-12-28-us'))
      .toBe(join('/renders', '2026-12-28-us.photographed.json'));
  });

  it('throws SidecarError for a file that is not a sidecar', async () => {
    await expect(readSidecarFile(await onDisk('{}'))).rejects.toThrow(SidecarError);
  });

  it('throws SidecarError for a version it does not know', async () => {
    const path = await onDisk(JSON.stringify({ ...sidecar, version: 2 }));

    await expect(readSidecarFile(path)).rejects.toThrow(/version/);
    await expect(readSidecarFile(path)).rejects.toThrow(SidecarError);
  });

  it.each([
    ['null', 'null', /object/],
    ['truncated JSON', '{"version": 1', /JSON/],
    ['an unknown list', JSON.stringify({ ...sidecar, list: 'de' }), /list/],
    ['a missing day', JSON.stringify({ ...sidecar, date: undefined }), /date/],
    ['no array of publications', JSON.stringify({ ...sidecar, photographed: {} }), /photographed/],
    ['an entry that is not an object', JSON.stringify({ ...sidecar, photographed: [null] }), /photographed\[0\]/],
    ['an entry without a rank', JSON.stringify({ ...sidecar, photographed: [highlight('a.fr')] }), /photographed\[0\]\.rank/],
    ['an entry without a url', JSON.stringify({ ...sidecar, photographed: [{ ...entry(1, 'a.fr'), url: 3 }] }), /photographed\[0\]\.url/],
  ])('throws SidecarError naming what is wrong: %s', async (_, content, message) => {
    const path = await onDisk(content);

    await expect(readSidecarFile(path)).rejects.toThrow(SidecarError);
    await expect(readSidecarFile(path)).rejects.toThrow(message);
  });

  it.each([
    ['shuffled', [2, 1], /photographed\[0\]\.rank/],
    ['repeated', [1, 1], /photographed\[1\]\.rank/],
  ])('throws SidecarError when the ranks are %s', async (_, ranks, message) => {
    const photographed = ranks.map((rank, index) => entry(rank, `${index}.fr`));
    const path = await onDisk(JSON.stringify({ ...sidecar, photographed }));

    await expect(readSidecarFile(path)).rejects.toThrow(SidecarError);
    await expect(readSidecarFile(path)).rejects.toThrow(message);
  });

  it('reads back every list a publisher posts to', async () => {
    const covered = { fr: true, 'coop-medias': true, us: true } satisfies Record<PublisherList, true>;

    expect(PUBLISHER_LISTS).toEqual(Object.keys(covered));
    for (const list of PUBLISHER_LISTS) {
      const path = await onDisk(JSON.stringify({ ...sidecar, list }));

      expect((await readSidecarFile(path)).list).toBe(list);
    }
  });

  it('throws SidecarError for a file that is not there', async () => {
    await expect(readSidecarFile(join(outDir, 'absent.json'))).rejects.toThrow(SidecarError);
  });
});
