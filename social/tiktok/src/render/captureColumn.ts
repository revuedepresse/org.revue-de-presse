import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { captureUrlFor } from './captureUrl.ts';
import { within } from './within.ts';
import type { DockBox } from './panFilter.ts';
import { publicationsPhotographed } from './photographedPublications.ts';
import {
  CAPTURE_HEADROOM_PX,
  HOLD_END_MS,
  HOLD_TOP_MS,
  scrollMsFor,
  scrollTargetFor,
} from './scrollChoreo.ts';
import {
  CHROME_SELECTORS,
  DEFAULT_ITEM_LIMIT,
  RenderArtifactError,
  RenderInvariantError,
  RenderNavigationError,
  type RecordOpts,
} from './recordScroll.ts';

export const DEVICE_SCALE_FACTOR = 2;
const PICTURES_TIMEOUT_MS = 30_000;
export const DOCK_SELECTOR = '.rdp-app__mobile-dock';
export const AUTHOR_SELECTOR = '.rdp-bsky-post__author';

export interface CapturedColumn {
  columnPath: string;
  dockPath?: string;
  dock?: DockBox;
  distancePx: number;
  targetPanMs: number;
  holdTopMs: number;
  holdEndMs: number;
  itemsShown: number;
  // The handle of each publication the pan reaches, in that order.
  publications: string[];
}

export async function captureColumn(opts: RecordOpts): Promise<CapturedColumn> {
  const base = opts.fileBase ?? opts.date;
  await mkdir(opts.outDir, { recursive: true });
  const columnPath = join(opts.outDir, `.${base}.column.png`);
  const dockPath = join(opts.outDir, `.${base}.dock.png`);

  const browser = await chromium.launch({
    headless: true,
    args: ['--font-render-hinting=none'],
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 540, height: 960 },
      deviceScaleFactor: DEVICE_SCALE_FACTOR,
      // addStyleTag below injects a <style> element, which the site's
      // style-src refuses. The capture renders the page, it does not audit
      // the policy, and this browser is never a visitor's.
      bypassCSP: true,
    });
    const page = await context.newPage();

    const url = captureUrlFor(opts.baseUrl, opts.date, opts.list);
    let resp;
    try {
      resp = await page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 });
    } catch (e) {
      throw new RenderNavigationError(`goto failed for ${url}: ${(e as Error).message}`);
    }
    if (!resp || resp.status() >= 400) {
      throw new RenderNavigationError(`status ${resp?.status() ?? 'no-response'} for ${url}`);
    }

    await page.addStyleTag({
      content: [
        `${CHROME_SELECTORS.join(',\n')} { display: none !important; }`,
        `body { padding-top: ${CAPTURE_HEADROOM_PX}px !important; }`,
      ].join('\n'),
    });

    for (const selector of CHROME_SELECTORS) {
      if (await page.locator(selector).first().isVisible()) {
        throw new RenderInvariantError(`expected ${selector} to be hidden, it is visible`);
      }
    }

    const itemsCount = await page.locator('.rdp-app__post-item').count();
    if (itemsCount < 1) {
      throw new RenderInvariantError(`expected at least 1 .rdp-app__post-item, got ${itemsCount}`);
    }

    // Nothing may arrive after the shutter: a lazy avatar would otherwise be
    // frozen blank into every frame of the pan.
    await within(page.evaluate(async () => {
      for (const img of Array.from(document.querySelectorAll('img'))) {
        img.loading = 'eager';
        if (img.getAttribute('decoding') !== null) img.decoding = 'sync';
      }
      await document.fonts.ready;
      await Promise.all(
        Array.from(document.querySelectorAll('img'))
          .filter((img) => !img.complete)
          .map(
            (img) =>
              new Promise<void>((resolve) => {
                img.addEventListener('load', () => resolve(), { once: true });
                img.addEventListener('error', () => resolve(), { once: true });
              }),
          ),
      );
    }), PICTURES_TIMEOUT_MS, 'the pictures of the page');
    await page.waitForLoadState('networkidle');

    const geometry = await page.evaluate(({ shown, authorSelector }: { shown: number; authorSelector: string }) => {
      const items = Array.from(document.querySelectorAll('.rdp-app__post-item')) as HTMLElement[];
      const photographed = items.slice(0, Math.min(shown, items.length));
      const last = photographed[photographed.length - 1] ?? null;

      let bottomOverlayHeight = 0;
      for (const element of Array.from(document.querySelectorAll('body *')) as HTMLElement[]) {
        const style = getComputedStyle(element);
        if (style.position !== 'fixed' && style.position !== 'sticky') continue;
        if (style.display === 'none' || style.visibility === 'hidden') continue;

        const box = element.getBoundingClientRect();
        if (box.width < window.innerWidth * 0.5) continue;
        if (box.bottom < window.innerHeight - 2) continue;

        bottomOverlayHeight = Math.max(bottomOverlayHeight, box.height);
      }

      return {
        lastItemBottom: last ? last.getBoundingClientRect().bottom + window.scrollY : 0,
        viewportHeight: window.innerHeight,
        bottomOverlayHeight,
        found: last !== null,
        profileUrls: photographed.map(
          (item) => item.querySelector(authorSelector)?.getAttribute('href') ?? null,
        ),
      };
    }, { shown: opts.itemLimit ?? DEFAULT_ITEM_LIMIT, authorSelector: AUTHOR_SELECTOR });

    const itemsShown = Math.min(opts.itemLimit ?? DEFAULT_ITEM_LIMIT, itemsCount);
    const targetY = geometry.found ? scrollTargetFor(geometry) : 0;
    const publications = publicationsPhotographed(geometry.profileUrls);

    const dockLocator = page.locator(DOCK_SELECTOR).first();
    const docked = (await dockLocator.count()) > 0 && (await dockLocator.isVisible());
    let dock: DockBox | undefined;

    if (docked) {
      const box = await dockLocator.boundingBox();
      if (box !== null) {
        await dockLocator.screenshot({ path: dockPath });
        dock = {
          x: Math.round(box.x * DEVICE_SCALE_FACTOR),
          y: Math.round(box.y * DEVICE_SCALE_FACTOR),
          width: Math.round(box.width * DEVICE_SCALE_FACTOR),
          height: Math.round(box.height * DEVICE_SCALE_FACTOR),
        };
      }
      await page.addStyleTag({ content: `${DOCK_SELECTOR} { display: none !important; }` });
    }

    await page.screenshot({ path: columnPath, fullPage: true });
    await context.close();

    return {
      columnPath,
      dockPath: dock !== undefined ? dockPath : undefined,
      dock,
      distancePx: Math.round(targetY * DEVICE_SCALE_FACTOR),
      targetPanMs: scrollMsFor(targetY, itemsShown),
      holdTopMs: HOLD_TOP_MS,
      holdEndMs: HOLD_END_MS,
      itemsShown,
      publications,
    };
  } catch (e) {
    if (
      e instanceof RenderNavigationError ||
      e instanceof RenderInvariantError ||
      e instanceof RenderArtifactError
    ) {
      throw e;
    }
    throw new RenderArtifactError(`column capture failed: ${(e as Error).message}`);
  } finally {
    await browser.close();
  }
}
