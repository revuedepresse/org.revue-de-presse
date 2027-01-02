import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { HEIGHT, WIDTH } from '../render/panFilter.ts';
import { planPan, type PanPlan } from '../render/panPlan.ts';
import { renderPan } from '../render/renderPan.ts';
import { HOLD_END_MS, HOLD_TOP_MS, MIN_SCROLL_MS, MS_PER_POST, SCROLL_SPEED_PX_PER_SEC } from '../render/scrollChoreo.ts';
import { cardPage, localeOf, type ReadyCard } from './cardPage.ts';
import { siteList, siteLooks } from './siteCard.ts';

export const FPS = 60;
const SCALE = 2;
// Chromium stops painting past 16,384 pixels.
export const TALLEST_PX = 16_000;
const FONT = fileURLToPath(new URL('../../../../nuxt/public/fonts/roboto-regular.woff2', import.meta.url));

export class TooTallError extends Error {}

const LONGEST_MS = 60_000;

/** The daily video's pace, for as long as it ends within a minute. */
export function planStudio(columnHeight: number, cards: number): PanPlan {
  const distancePx = columnHeight - HEIGHT;
  const byDistance = (distancePx / SCALE / SCROLL_SPEED_PX_PER_SEC) * 1_000;
  const targetPanMs = Math.min(LONGEST_MS - HOLD_TOP_MS - HOLD_END_MS, Math.max(MIN_SCROLL_MS, byDistance, cards * MS_PER_POST));

  return planPan({ distancePx, targetPanMs, holdTopMs: HOLD_TOP_MS, holdEndMs: HOLD_END_MS, fps: FPS });
}

/** Photographs the cards as one column, and answers with its height in pixels. */
export async function photographCards(cards: readonly ReadyCard[], list: string, columnPath: string): Promise<number> {
  const [font, looks, draw] = await Promise.all([readFile(FONT, 'base64').catch(() => undefined), siteLooks(), siteList()]);
  const content = await cardPage(cards, localeOf(list), draw, { ...looks, font });
  const browser = await chromium.launch({ headless: true, args: ['--font-render-hinting=none'] });
  try {
    const context = await browser.newContext({
      viewport: { width: WIDTH / SCALE, height: HEIGHT / SCALE },
      deviceScaleFactor: SCALE,
      javaScriptEnabled: false,
      offline: true,
    });
    const page = await context.newPage();
    await page.setContent(content, { waitUntil: 'load', timeout: 30_000 });

    await page.evaluate(() => Promise.all(Array.from(document.images, (image) => image.decode().catch(() => undefined))));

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

export async function renderStudio(cards: readonly ReadyCard[], list: string, directory: string): Promise<string> {
  const columnPath = join(directory, 'column.png');
  const videoPath = join(directory, 'video.mp4');
  const plan = planStudio(await photographCards(cards, list, columnPath), cards.length);
  await renderPan({ columnPath }, plan, videoPath, FPS);
  await rm(columnPath, { force: true });

  return videoPath;
}
