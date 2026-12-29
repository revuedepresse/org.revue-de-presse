import { mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { artefactsHoldFor, sidecarPathFor } from './sidecar.ts';

const DAY = '2026-12-28';
const FILE_BASE = DAY;

let dir: string;
let videoPath: string;
let sidecarPath: string;

const sidecarOf = (over: Record<string, unknown> = {}) => JSON.stringify({
  version: 1, date: DAY, list: 'fr', ranking: 'most-shared', photographed: [], ...over,
});

const ask = () => artefactsHoldFor({ videoPath, sidecarPath, date: DAY, list: 'fr' });

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'artefacts-'));
  videoPath = join(dir, `${FILE_BASE}.mp4`);
  sidecarPath = sidecarPathFor(dir, FILE_BASE);
});
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

describe('artefactsHoldFor', () => {
  it('holds when the video and its sidecar are both there and name the day', async () => {
    await writeFile(videoPath, 'mp4');
    await writeFile(sidecarPath, sidecarOf());
    expect(await ask()).toBe(true);
  });

  it('does not hold when the video is absent', async () => {
    await writeFile(sidecarPath, sidecarOf());
    expect(await ask()).toBe(false);
  });

  it('does not hold when the sidecar is absent', async () => {
    await writeFile(videoPath, 'mp4');
    expect(await ask()).toBe(false);
  });

  it('does not hold when the video is empty', async () => {
    await writeFile(videoPath, '');
    await writeFile(sidecarPath, sidecarOf());
    expect(await ask()).toBe(false);
  });

  it('does not hold when the sidecar describes another day', async () => {
    await writeFile(videoPath, 'mp4');
    await writeFile(sidecarPath, sidecarOf({ date: '2026-12-27' }));
    expect(await ask()).toBe(false);
  });

  it('does not hold when the sidecar describes another list', async () => {
    await writeFile(videoPath, 'mp4');
    await writeFile(sidecarPath, sidecarOf({ list: 'us' }));
    expect(await ask()).toBe(false);
  });

  it('does not hold when the sidecar is older than the video it describes', async () => {
    await writeFile(sidecarPath, sidecarOf());
    await writeFile(videoPath, 'mp4');
    const old = new Date(Date.now() - 60_000);
    await utimes(sidecarPath, old, old);
    expect(await ask()).toBe(false);
  });

  it('does not hold when the sidecar is not readable as a sidecar', async () => {
    await writeFile(videoPath, 'mp4');
    await writeFile(sidecarPath, 'not json');
    expect(await ask()).toBe(false);
  });
});
