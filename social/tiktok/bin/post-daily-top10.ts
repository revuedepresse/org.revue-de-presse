#!/usr/bin/env tsx
import { config as dotenvConfig } from 'dotenv';
import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLogger } from '@revue-de-presse/social-shared/logger';
import { yesterdayIn, zoneForPublisherList } from '@revue-de-presse/social-shared/publisherLocale';
import { DEFAULT_RANKING } from '@revue-de-presse/addresses/rankings';

import { loadEnv } from '../src/env.ts';
import {
  RenderInvariantError,
  RenderNavigationError,
  RenderArtifactError,
} from '../src/render/recordScroll.ts';
import { captureColumn, type CapturedColumn } from '../src/render/captureColumn.ts';
import {
  EditionNotPublishedError,
  assertEditionPublished,
} from '../src/render/editionPublished.ts';
import { planPan } from '../src/render/panPlan.ts';
import { renderPan, RenderPanError } from '../src/render/renderPan.ts';
import {
  RankingDisagreementError,
  assertRankingAgrees,
} from '../src/render/photographedPublications.ts';
import {
  PAGE_ITEMS_PER_PAGE,
  createRevueDePresseClient,
  type Highlight,
} from '@revue-de-presse/social-shared/revueDePresseClient';
import {
  buildSidecar,
  artefactsHoldFor,
  fileBaseFor,
  sidecarPathFor,
  writeSidecarFile,
} from '@revue-de-presse/social-shared/sidecar';
import { buildCaption } from '../src/caption.ts';
import { TIKTOK_ACCOUNTS } from '../src/tiktokMentions.ts';
import { loadAccounts } from '@revue-de-presse/social-shared/vetting';
import { writeCaptionFile } from '../src/captionFile.ts';
import { refreshAccessToken } from '../src/tiktok/oauth.ts';
import { persistRefreshToken } from '../src/tiktok/rotateSecret.ts';
import { publishVideo } from '../src/tiktok/publish.ts';
import { alreadyPublished } from '@revue-de-presse/social-shared/publicationRecord';
import { ALREADY_OUT, publishOnce } from '@revue-de-presse/social-shared/publishOnce';
import {
  TikTokAuthError,
  TikTokClientCredentialsError,
  TikTokInitError,
  TikTokUploadError,
  TikTokPublishFailedError,
  TikTokStatusTimeoutError,
  TikTokRotateError,
} from '../src/tiktok/types.ts';

const HERE = resolve(fileURLToPath(import.meta.url), '..', '..');
const ENV_PATH = resolve(HERE, '.env.local');
const OUT_DIR = resolve(HERE, 'out');
const RECORD_PATH = process.env.PUBLICATION_RECORD_PATH ?? resolve(OUT_DIR, 'published.json');
const CHANNEL = 'tiktok';


async function main(): Promise<number> {
  dotenvConfig({ path: ENV_PATH });

  let env: ReturnType<typeof loadEnv>;
  try {
    env = loadEnv();
  } catch (e) {
    process.stderr.write(`${(e as Error).message}\n`);
    return 2;
  }

  // Same behaviour as before the shared factory: TikTok decides on a terminal
  // by stdout.isTTY and takes its level from the validated env object.
  const logger = createLogger({
    level: env.LOG_LEVEL,
    pretty: process.stdout.isTTY,
    colorize: false,
  });
  const list = env.PUBLISHER_LIST;
  // The day a list calls yesterday is counted on its readers' clock.
  const date = env.DATE_OVERRIDE ?? yesterdayIn(zoneForPublisherList(list));
  logger.info({ date, list, mode: env.PUBLISH_MODE, dryRun: env.DRY_RUN }, 'starting tiktok post');

  if (!env.PUBLISH_AGAIN && (await alreadyPublished(RECORD_PATH, { channel: CHANNEL, list, date }))) {
    logger.info({ date, list }, 'already out, nothing to do');
    return ALREADY_OUT;
  }

  await mkdir(OUT_DIR, { recursive: true });

  const fileBase = fileBaseFor(date, list, env.OUT_VARIANT);
  const mp4Path = resolve(OUT_DIR, `${fileBase}.mp4`);

  const client = createRevueDePresseClient({
    baseUrl: env.API_BASE_URL,
    clientSecret: env.API_CLIENT_SECRET,
  });
  const sidecarPath = sidecarPathFor(OUT_DIR, fileBase);

  // A repeat run for the same day would capture the same page and render the
  // same frames: the browser, the render and the reads they need are the
  // expensive part, and the upload below is not.
  if (await artefactsHoldFor({ videoPath: mp4Path, sidecarPath, date, list })) {
    logger.info(
      { mp4Path, sidecarPath, date, list },
      'the day\'s video and sidecar are already made; skipping capture and render',
    );
  } else {
    let column: CapturedColumn;
    let ranked: Highlight[];

    try {
      // Before the browser: a list whose page the site does not serve yet has
      // nothing to record, and that is a turn not come rather than a failure.
      await assertEditionPublished(env.NUXT_CAPTURE_URL, date, list);

      // A sidecar must never outlive the video it describes.
      await rm(sidecarPathFor(OUT_DIR, fileBase), { force: true });

      column = await captureColumn({
        baseUrl: env.NUXT_CAPTURE_URL,
        date,
        list,
        itemLimit: env.ITEMS_PER_VIDEO,
        outDir: OUT_DIR,
        fileBase,
      });
      ranked = await client.fetchTop(date, { list, limit: PAGE_ITEMS_PER_PAGE });
      assertRankingAgrees(column.publications, ranked.map((h) => h.screenName), { date, list });

      const plan = planPan({
        distancePx: column.distancePx,
        targetPanMs: column.targetPanMs,
        holdTopMs: column.holdTopMs,
        holdEndMs: column.holdEndMs,
        fps: env.VIDEO_FPS,
      });
      logger.info(
        {
          columnPath: column.columnPath,
          distancePx: column.distancePx,
          pxPerFrame: Math.round(plan.pxPerFrame * 100) / 100,
          pxPerSecond: Math.round(plan.pxPerFrame * env.VIDEO_FPS),
          totalFrames: plan.totalFrames,
          durationMs: Math.round(plan.durationMs),
        },
        'column captured',
      );

      await renderPan(column, plan, mp4Path, env.VIDEO_FPS);
      logger.info({ mp4Path }, 'pan rendered');

      // Kept until the render has succeeded, so a failure leaves the frames it
      // failed on to look at.
      await rm(column.columnPath, { force: true });
      if (column.dockPath !== undefined) await rm(column.dockPath, { force: true });
    } catch (e) {
      if (e instanceof RenderInvariantError) { logger.error({ err: e.message }, 'invariant'); return 10; }
      if (e instanceof RenderNavigationError) { logger.error({ err: e.message }, 'nav'); return 11; }
      if (e instanceof RenderArtifactError) { logger.error({ err: e.message }, 'artifact'); return 12; }
      if (e instanceof RenderPanError) { logger.error({ err: e.message }, 'pan'); return 15; }
      if (e instanceof RankingDisagreementError) {
        logger.error({ err: e.message, list, date }, 'the page captured is not showing the day\'s ranking');
        return 16;
      }
      logger.error({ err: (e as Error).message }, 'render');
      return 1;
    }

    const accounts = await loadAccounts(client, TIKTOK_ACCOUNTS, (err) =>
      logger.warn({ err: (err as Error).message }, 'vetted accounts unavailable; using the committed map'),
    );
    const caption = buildCaption(
      column.publications.map((screenName) => ({ screenName })),
      date,
      list,
      accounts,
    );
    process.stdout.write('\n--- Suggested caption (paste in TikTok app) ---\n');
    process.stdout.write(caption);
    process.stdout.write('\n--- end caption ---\n');

    try {
      const captionPath = await writeCaptionFile(OUT_DIR, fileBase, caption);
      logger.info({ captionPath }, 'caption written');
      const writtenSidecar = await writeSidecarFile(
        OUT_DIR,
        fileBase,
        buildSidecar(column.publications, ranked, { date, list, ranking: DEFAULT_RANKING }),
      );
      logger.info({ sidecarPath: writtenSidecar }, 'sidecar written');
    } catch (e) {
      logger.error({ err: (e as Error).message }, 'caption or sidecar file');
      return 14;
    }
  }

  if (env.DRY_RUN) {
    logger.info('DRY_RUN=true; skipping TikTok publish');
    return 0;
  }

  let access: string;
  let newRefresh: string;
  try {
    if (
      env.TIKTOK_CLIENT_KEY === undefined ||
      env.TIKTOK_CLIENT_SECRET === undefined ||
      env.TIKTOK_REFRESH_TOKEN === undefined
    ) {
      logger.error('reached the publish step without TikTok credentials');
      return 2;
    }

    const t = await refreshAccessToken({
      TIKTOK_CLIENT_KEY:    env.TIKTOK_CLIENT_KEY,
      TIKTOK_CLIENT_SECRET: env.TIKTOK_CLIENT_SECRET,
      TIKTOK_REFRESH_TOKEN: env.TIKTOK_REFRESH_TOKEN,
    });
    access = t.accessToken;
    newRefresh = t.newRefreshToken;
  } catch (e) {
    if (e instanceof TikTokAuthError) {
      logger.error({ err: e.message }, 'refresh_token rejected - re-run `make tiktok-bootstrap`');
      return 20;
    }
    if (e instanceof TikTokClientCredentialsError) { logger.error({ err: e.message }, 'client credentials'); return 21; }
    logger.error({ err: (e as Error).message }, 'oauth');
    return 1;
  }

  try {
    await persistRefreshToken(newRefresh, { envFilePath: ENV_PATH, pat: env.TIKTOK_SECRET_ROTATOR_PAT });
    logger.info('refresh_token rotated');
  } catch (e) {
    if (e instanceof TikTokRotateError) {
      logger.error({ err: e.message }, 'rotation failed BEFORE publish');
      process.stderr.write(`NEW_REFRESH_TOKEN=${newRefresh}\n`);
      return 26;
    }
    throw e;
  }

  try {
    const outcome = await publishOnce({
      path: RECORD_PATH,
      what: { channel: CHANNEL, list, date },
      again: env.PUBLISH_AGAIN,
      publish: async () => {
        const r = await publishVideo({
          accessToken: access,
          mp4Path,
          caption: '',
          mode: env.PUBLISH_MODE,
        });
        logger.info(
          { publishId: r.publishId, finalStatus: r.finalStatus, postUrls: r.postUrls },
          'tiktok publish complete',
        );

        return r.publishId;
      },
    });

    if (outcome.state === 'already-out') {
      logger.info({ date, list, reference: outcome.reference }, 'already out, nothing to do');
      return ALREADY_OUT;
    }

    return 0;
  } catch (e) {
    if (e instanceof EditionNotPublishedError) {
      logger.warn({ err: e.message, list }, 'edition not published yet');
      return 21;
    }
    if (e instanceof TikTokInitError) { logger.error({ err: e.message }, 'init'); return 22; }
    if (e instanceof TikTokUploadError) { logger.error({ err: e.message }, 'upload'); return 23; }
    if (e instanceof TikTokPublishFailedError) { logger.error({ err: e.message }, 'publish FAILED'); return 24; }
    if (e instanceof TikTokStatusTimeoutError) { logger.error({ err: e.message }, 'poll timeout'); return 25; }
    logger.error({ err: (e as Error).message }, 'publish');
    return 1;
  }
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    process.stderr.write((e as Error).stack ?? String(e));
    process.exit(1);
  });
