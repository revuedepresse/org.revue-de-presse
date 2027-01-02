import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execa } from 'execa';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Card } from '../src/studio/cards.ts';
import { photographCards, renderStudio, TALLEST_PX, TooTallError } from '../src/studio/renderStudio.ts';

const PICTURE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const card = (text: string, pictures = 0): Card => ({
  name: 'Camille', handle: 'c.example', avatar: PICTURE, at: new Date('2027-01-01T12:00:00Z'), metrics: { replies: 0, reposts: 1, likes: 2 }, text, outlet: 'lemonde.fr', headline: 'Un titre qui tient sur une ligne ou deux',
  pictures: Array.from({ length: pictures }, () => ({ url: PICTURE, alt: '' })),
});
const times = (n: number, text: string, pictures = 0): Card[] => Array.from({ length: n }, (_, i) => card(`${i + 1}. ${text}`, pictures));

describe('a video of cards', { timeout: 600_000 }, () => {
  let directory: string;
  beforeAll(async () => { directory = await mkdtemp(join(tmpdir(), 'studio-render-')); });
  afterAll(() => rm(directory, { recursive: true, force: true }));

  it('scrolls even over six short posts, and holds ten of the longest', async () => {
    const column = join(directory, 'c.png');
    const short = await photographCards(times(6, 'Court.'), 'fr', column);
    const long = await photographCards(times(10, 'Des mots assez longs pour tenir '.repeat(9), 4), 'fr', column);

    expect(short).toBeGreaterThan(1_920);
    expect(long).toBeLessThanOrEqual(TALLEST_PX);
  });

  it('refuses posts no size would fit, rather than cut them', async () => {
    await expect(photographCards(times(10, 'a\n'.repeat(149)), 'fr', join(directory, 'c.png'))).rejects.toThrow(TooTallError);
  });

  it('ends within a minute, upright, in a form TikTok takes', async () => {
    const video = await renderStudio(times(10, 'Des mots assez longs 🗞️ '.repeat(10), 2), 'us', directory);
    const { stdout } = await execa('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', video]);
    const { streams, format } = JSON.parse(stdout);
    const pictures = streams.find((s: { codec_type: string }) => s.codec_type === 'video');

    expect(pictures).toMatchObject({ width: 1_080, height: 1_920, codec_name: 'h264', pix_fmt: 'yuv420p' });
    expect(Number(format.duration)).toBeGreaterThan(30);
    expect(Number(format.duration)).toBeLessThan(60.1);
    expect(Number(format.size)).toBeLessThan(100_000_000);
  });
});
