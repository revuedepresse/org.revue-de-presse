import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { VettedAccount } from '@revue-de-presse/social-shared/revueDePresseClient';
import { readSidecarFile, sidecarPathFor, type Sidecar } from '@revue-de-presse/social-shared/sidecar';

import { fileBaseFor, type Env } from '../env.ts';
import { stageVideo, stagedUrlFor, sweepStaged } from '../media/stage.ts';
import { ThreadsContainerTimeout } from '../threads/publish.ts';
import { postLength, fits } from './fit.ts';
import type { Lock } from './lock.ts';
import { defaultLock } from './locks.ts';
import {
  InvalidThread,
  ThreadAlreadyPublished,
  ThreadLocked,
  publishThread,
  type PublishThreadDeps,
} from './publishThread.ts';
import { renderDailyPost, type ThreadPost } from './renderThread.ts';
import { ThreadStateError, type StateStore } from './stateStore.ts';
import { defaultStateStore } from './stateStores.ts';

export const EXIT = {
  OK: 0,
  FAILED: 1,
  CONFIG: 2,
  TIMEOUT: 3,
  SIDECAR: 4,
  RENDER_MISSING: 5,
  STAGING: 6,
  UNREACHABLE: 7,
  ALREADY_PUBLISHED: 8,
  LOCKED: 9,
  INVALID_THREAD: 10,
  UNRENDERABLE: 11,
  STATE: 12,
} as const;

const MEDIA_KEEP_DAYS = 7;
const PROBE_TIMEOUT_MS = 30_000;

type Log = Record<'info' | 'warn' | 'error', (fields: object, message: string) => void>;

export type DailyDeps = Pick<
  PublishThreadDeps,
  'createVideoContainer' | 'createTextContainer' | 'waitForContainer' | 'publishContainer'
> & {
  fetch: typeof fetch;
  fetchVettedAccounts: (platform: 'threads') => Promise<VettedAccount[]>;
  refreshToken: (accessToken: string) => Promise<string>;
  write: (text: string) => void;
  log: Log;
  lock?: Lock;
  stateStore?: StateStore;
};

class Refusal extends Error {
  constructor(
    public readonly code: number,
    message: string,
    public readonly fields: object = {},
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'Refusal';
  }
}

const reason = (err: unknown): string => err instanceof Error ? err.message : String(err);

async function readDay(env: Env): Promise<Sidecar> {
  const path = sidecarPathFor(env.renderDir, fileBaseFor(env.date, env.list));
  let sidecar: Sidecar;
  try {
    sidecar = await readSidecarFile(path);
  } catch (err) {
    throw new Refusal(EXIT.SIDECAR, `no readable sidecar: ${reason(err)}`, { path }, { cause: err });
  }
  if (sidecar.date !== env.date || sidecar.list !== env.list) {
    throw new Refusal(EXIT.SIDECAR, `the sidecar describes ${sidecar.list} ${sidecar.date}`, { path });
  }

  return sidecar;
}

async function findRender(env: Env): Promise<string> {
  const path = join(env.renderDir, `${fileBaseFor(env.date, env.list)}.mp4`);
  const found = await stat(path).catch(() => null);
  if (found === null || !found.isFile() || found.size === 0) {
    throw new Refusal(EXIT.RENDER_MISSING, 'no render for the sidecar', { path });
  }

  return path;
}

async function stage(env: Env, renderPath: string, log: Log): Promise<void> {
  try {
    const { path, staged } = await stageVideo(renderPath, env.mediaDir, env.date, env.list);
    log.info({ path, staged }, staged ? 'video staged' : 'video already staged');
  } catch (err) {
    throw new Refusal(EXIT.STAGING, `the video cannot be staged: ${reason(err)}`, {}, { cause: err });
  }
}

// Meta fetches the URL itself, and a root post whose video it cannot fetch cannot be taken back.
async function probe(url: string, deps: DailyDeps): Promise<void> {
  let res: Response;
  try {
    res = await deps.fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
  } catch (err) {
    throw new Refusal(EXIT.UNREACHABLE, `the staged URL does not answer: ${reason(err)}`, { url }, { cause: err });
  }

  const type = res.headers.get('content-type') ?? '';
  if (res.status !== 200 || !type.toLowerCase().startsWith('video/')) {
    throw new Refusal(EXIT.UNREACHABLE, `the staged URL answers ${res.status} ${type}`.trim(), { url });
  }
}

async function loadAccounts(deps: DailyDeps): Promise<VettedAccount[]> {
  try {
    return await deps.fetchVettedAccounts('threads');
  } catch (err) {
    deps.log.warn({ err: reason(err) }, 'vetted accounts unavailable; posting without mentions');

    return [];
  }
}

function render(env: Env, sidecar: Sidecar, videoUrl: string, accounts: VettedAccount[]): ThreadPost[] {
  const { dayUrl, appUrl } = env;
  try {
    return [renderDailyPost(sidecar, { videoUrl, dayUrl, appUrl, accounts })];
  } catch (err) {
    throw new Refusal(EXIT.UNRENDERABLE, `the thread cannot be rendered: ${reason(err)}`, {}, { cause: err });
  }
}

function preview(env: Env, videoUrl: string, posts: readonly ThreadPost[], write: DailyDeps['write']): void {
  write(`dry run: ${env.list} ${env.date}, nothing is staged or published\nvideo ${videoUrl}\n\n`);
  posts.forEach((post, index) => {
    const { chars, bytes } = postLength(post.text);
    const verdict = fits(post.text) ? 'fits' : 'TOO LONG';
    write(
      `--- post ${index + 1}/${posts.length} (${chars} chars, ${bytes} bytes, ${verdict}) #${post.topicTag}\n` +
      `${post.text}\n\n`,
    );
  });
}

async function accessTokenFor(env: Env, deps: DailyDeps): Promise<string> {
  try {
    return await deps.refreshToken(env.accessToken);
  } catch (err) {
    deps.log.warn({ err: reason(err) }, 'token not refreshed; continuing with the current one');

    return env.accessToken;
  }
}

export function exitCodeFor(err: unknown): number {
  if (err instanceof Refusal) return err.code;
  if (err instanceof ThreadAlreadyPublished) return EXIT.ALREADY_PUBLISHED;
  if (err instanceof ThreadLocked) return EXIT.LOCKED;
  if (err instanceof InvalidThread) return EXIT.INVALID_THREAD;
  if (err instanceof ThreadStateError) return EXIT.STATE;
  if (err instanceof ThreadsContainerTimeout) return EXIT.TIMEOUT;

  return EXIT.FAILED;
}

// Asked first, so that a rerun answers "published" whatever else has changed since.
async function refuseIfPublished(env: Env, store: StateStore): Promise<void> {
  const record = await store.readThreadRecord(env.statePath, env.date, env.list);
  if (record !== null && record.completedAt !== null) {
    throw new ThreadAlreadyPublished(env.date, env.list);
  }
}

async function run(env: Env, deps: DailyDeps): Promise<void> {
  const live = env.publishMode === 'live';
  const store = deps.stateStore ?? defaultStateStore;
  if (live) await refuseIfPublished(env, store);

  const sidecar = await readDay(env);
  const renderPath = await findRender(env);
  const videoUrl = env.videoUrl ?? stagedUrlFor(env.mediaBaseUrl ?? '', env.date, env.list);
  if (live) {
    await stage(env, renderPath, deps.log);
    await probe(videoUrl, deps);
  }
  const posts = render(env, sidecar, videoUrl, await loadAccounts(deps));
  if (!live) {
    preview(env, videoUrl, posts, deps.write);

    return;
  }

  const postIds = await publishThread(posts, {
    statePath: env.statePath,
    date: env.date,
    list: env.list,
    userId: env.userId,
    accessToken: await accessTokenFor(env, deps),
    createVideoContainer: deps.createVideoContainer,
    createTextContainer: deps.createTextContainer,
    waitForContainer: deps.waitForContainer,
    publishContainer: deps.publishContainer,
    lock: deps.lock ?? defaultLock,
    stateStore: store,
  });
  deps.log.info({ postIds }, 'thread published');

  // The thread is out: a failed sweep must not report the run as failed.
  try {
    await sweepStaged(env.mediaDir, MEDIA_KEEP_DAYS);
  } catch (err) {
    deps.log.warn({ err: reason(err) }, 'staged videos not swept');
  }
}

/** Publishes, or on a dry run prints, one list's thread. Returns the exit code. */
export async function postDailyThread(env: Env, deps: DailyDeps): Promise<number> {
  try {
    await run(env, deps);

    return EXIT.OK;
  } catch (err) {
    const fields = err instanceof Refusal ? err.fields : {};
    const code = exitCodeFor(err);
    deps.log.error({ ...fields, list: env.list, date: env.date, code, err }, reason(err));

    return code;
  }
}
