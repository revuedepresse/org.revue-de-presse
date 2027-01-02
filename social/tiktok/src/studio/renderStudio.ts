import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { HEIGHT, WIDTH } from '../render/panFilter.ts';
import { planPan, type PanPlan } from '../render/panPlan.ts';
import { renderPan } from '../render/renderPan.ts';
import { cardPage, type ReadyCard } from './cardPage.ts';

export const FPS = 60;
const SCALE = 2;
// Chromium stops painting past 16,384 pixels.
export const TALLEST_PX = 16_000;
const FONT = fileURLToPath(new URL('../../../../nuxt/public/fonts/roboto-regular.woff2', import.meta.url));

export class TooTallError extends Error {}

export function planStudio(columnHeight: number): PanPlan {
  return planPan({ distancePx: columnHeight - HEIGHT, targetPanMs: 57_200, holdTopMs: 1_000, holdEndMs: 1_800, fps: FPS });
}

/** Photographs the cards as one column, and answers with its height in pixels. */
export async function photographCards(cards: readonly ReadyCard[], columnPath: string): Promise<number> {
  const font = await readFile(FONT, 'base64').catch(() => undefined);
  const browser = await chromium.launch({ headless: true, args: ['--font-render-hinting=none'] });
  try {
    const context = await browser.newContext({
      viewport: { width: WIDTH / SCALE, height: HEIGHT / SCALE },
      deviceScaleFactor: SCALE,
      javaScriptEnabled: false,
      offline: true,
    });
    const page = await context.newPage();
    await page.setContent(cardPage(cards, font), { waitUntil: 'load', timeout: 30_000 });

    // Long posts are set smaller rather than cut short.
    const heightAt = (zoom: number): Promise<number> =>
      page.evaluate((z) => {
        document.body.style.zoom = String(z);
        return Math.ceil(document.documentElement.getBoundingClientRect().height);
      }, zoom);
    let height = 0;
    for (const zoom of [1, 0.9, 0.8, 0.7, 0.6]) {
      height = await heightAt(zoom);
      if (height * SCALE <= TALLEST_PX) break;
    }
    if (height * SCALE > TALLEST_PX) throw new TooTallError('the posts do not fit');

    const clip = { x: 0, y: 0, width: WIDTH / SCALE, height: Math.max(height, HEIGHT / SCALE) };
    await page.screenshot({ path: columnPath, fullPage: true, clip });

    return clip.height * SCALE;
  } finally {
    await browser.close();
  }
}

export async function renderStudio(cards: readonly ReadyCard[], directory: string): Promise<string> {
  const columnPath = join(directory, 'column.png');
  const videoPath = join(directory, 'video.mp4');
  const plan = planStudio(await photographCards(cards, columnPath));
  await renderPan({ columnPath }, plan, videoPath, FPS);
  await rm(columnPath, { force: true });

  return videoPath;
}
