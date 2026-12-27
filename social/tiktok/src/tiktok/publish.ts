import { readFile, stat } from 'node:fs/promises';
import { TIKTOK } from './endpoints.ts';
import {
  InitResponseSchema,
  StatusResponseSchema,
  TikTokInitError,
  TikTokUploadError,
  TikTokPublishFailedError,
  TikTokStatusTimeoutError,
} from './types.ts';

const TIKTOK_HANDLE = 'revue_2_presse';

/** Whether a status-endpoint code may answer differently if asked again. */
function recoverable(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

export interface PublishOpts {
  accessToken: string;
  mp4Path: string;
  caption: string;
  mode: 'inbox';
  pollIntervalMs?: number;
  pollTimeoutMs?: number;
}

export interface PublishResult {
  publishId: string;
  finalStatus: 'INBOX_DELIVERED' | 'PUBLISHED';
  postUrls?: string[];
}

export async function publishVideo(opts: PublishOpts): Promise<PublishResult> {
  const stats = await stat(opts.mp4Path);
  const bytes = stats.size;

  const initUrl = TIKTOK.inboxInit;
  const initBody = {
    source_info: {
      source: 'FILE_UPLOAD',
      video_size: bytes,
      chunk_size: bytes,
      total_chunk_count: 1,
    },
  };

  const initRes = await fetch(initUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${opts.accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(initBody),
  });
  const initText = await initRes.text();
  if (!initRes.ok) {
    throw new TikTokInitError(`init ${initRes.status}: ${initText}`);
  }
  const init = InitResponseSchema.parse(JSON.parse(initText));
  const { publish_id, upload_url } = init.data;

  const mp4 = await readFile(opts.mp4Path);
  const upRes = await fetch(upload_url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Range': `bytes 0-${bytes - 1}/${bytes}`,
    },
    body: mp4,
  });
  if (!upRes.ok) {
    throw new TikTokUploadError(`upload ${upRes.status}: ${await upRes.text()}`);
  }

  const interval = opts.pollIntervalMs ?? 3000;
  const timeout = opts.pollTimeoutMs ?? 300_000;
  const deadline = Date.now() + timeout;
  let lastProblem = '';
  while (Date.now() < deadline) {
    let sRes: Response;
    try {
      sRes = await fetch(TIKTOK.publishStatus, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${opts.accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({ publish_id }),
      });
    } catch (error) {
      lastProblem = `request failed: ${String(error)}`;
      await new Promise((r) => setTimeout(r, interval));
      continue;
    }
    const sText = await sRes.text();
    if (!sRes.ok) {
      if (!recoverable(sRes.status)) {
        throw new TikTokPublishFailedError(`status ${sRes.status}: ${sText}`);
      }
      lastProblem = `status ${sRes.status}: ${sText}`;
      await new Promise((r) => setTimeout(r, interval));
      continue;
    }
    const status = StatusResponseSchema.parse(JSON.parse(sText)).data;
    if (status.status === 'SEND_TO_USER_INBOX') {
      return { publishId: publish_id, finalStatus: 'INBOX_DELIVERED' };
    }
    if (status.status === 'PUBLISH_COMPLETE') {
      const postUrls = status.publicaly_available_post_id?.map(
        (id) => `https://www.tiktok.com/@${TIKTOK_HANDLE}/video/${id}`,
      );
      return { publishId: publish_id, finalStatus: 'PUBLISHED', postUrls };
    }
    if (status.status === 'FAILED') {
      throw new TikTokPublishFailedError(
        `publish FAILED: ${status.fail_reason ?? 'unknown'}`,
      );
    }
    await new Promise((r) => setTimeout(r, interval));
  }
  throw new TikTokStatusTimeoutError(
    `status poll exceeded ${timeout}ms for publish_id ${publish_id}`
    + '; the video was accepted and is unconfirmed'
    + (lastProblem === '' ? '' : `; last answer: ${lastProblem}`),
  );
}
