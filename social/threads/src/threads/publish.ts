import { containerStatusUrl, containerUrl, publishUrl } from './endpoints.ts';
import {
  ContainerSchema,
  ContainerStatusSchema,
  GraphErrorSchema,
  type ContainerStatus,
} from './types.ts';

export class ThreadsPublishError extends Error {}
export class ThreadsContainerTimeout extends ThreadsPublishError {}

/** Meta answers some failures with HTTP 200 and an error body. */
async function readOrThrow(res: Response, what: string): Promise<unknown> {
  const text = await res.text();

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new ThreadsPublishError(`${what}: ${res.status} returned no JSON — ${text.slice(0, 200)}`);
  }

  const asError = GraphErrorSchema.safeParse(body);
  if (asError.success) {
    const e = asError.data.error;
    throw new ThreadsPublishError(
      `${what}: ${e.message ?? 'unknown error'}` +
      (e.code === undefined ? '' : ` (code ${e.code})`),
    );
  }

  if (!res.ok) {
    throw new ThreadsPublishError(`${what}: ${res.status} ${text.slice(0, 200)}`);
  }

  return body;
}

/**
 * Asks Meta to fetch the video and hold it as a container.
 *
 * `videoUrl` must be reachable by Meta over public HTTPS: there is no upload
 * endpoint, and a URL only this machine can resolve fails later, as
 * FAILED_DOWNLOADING_VIDEO, once the container already exists.
 */
export async function createVideoContainer(params: {
  userId: string;
  accessToken: string;
  videoUrl: string;
  text?: string;
  topicTag?: string;
}): Promise<string> {
  const body = new URLSearchParams({
    media_type:   'VIDEO',
    video_url:    params.videoUrl,
    access_token: params.accessToken,
  });
  if (params.text !== undefined && params.text !== '') {
    body.set('text', params.text);
  }
  if (params.topicTag !== undefined) {
    body.set('topic_tag', params.topicTag);
  }

  const res = await fetch(containerUrl(params.userId), {
    method:  'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });

  return ContainerSchema.parse(await readOrThrow(res, 'creating the video container')).id;
}

/** A text-only post: no hosted media, same threads_content_publish permission. */
export async function createTextContainer(params: {
  userId: string;
  accessToken: string;
  text: string;
  topicTag?: string;
  /** The id of the published post replied to, not of its container. */
  replyToId?: string;
}): Promise<string> {
  const body = new URLSearchParams({
    media_type:   'TEXT',
    text:         params.text,
    access_token: params.accessToken,
  });
  if (params.topicTag !== undefined) {
    body.set('topic_tag', params.topicTag);
  }
  if (params.replyToId !== undefined) {
    body.set('reply_to_id', params.replyToId);
  }

  const res = await fetch(containerUrl(params.userId), {
    method:  'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });

  return ContainerSchema.parse(await readOrThrow(res, 'creating the text container')).id;
}

export async function readContainerStatus(params: {
  containerId: string;
  accessToken: string;
}): Promise<ContainerStatus> {
  const url = new URL(containerStatusUrl(params.containerId));
  url.searchParams.set('fields', 'id,status,error_message');
  url.searchParams.set('access_token', params.accessToken);

  const res = await fetch(url, { method: 'GET' });

  return ContainerStatusSchema.parse(await readOrThrow(res, 'reading the container status'));
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Waits for FINISHED. A container published before then is refused. */
export async function waitForContainer(params: {
  containerId: string;
  accessToken: string;
  timeoutMs?: number;
  intervalMs?: number;
  onPoll?: (status: ContainerStatus, elapsedMs: number) => void;
}): Promise<ContainerStatus> {
  const timeoutMs = params.timeoutMs ?? 300_000;
  const intervalMs = params.intervalMs ?? 5_000;
  const startedAt = Date.now();

  for (;;) {
    const status = await readContainerStatus(params);
    const elapsed = Date.now() - startedAt;
    params.onPoll?.(status, elapsed);

    if (status.status === 'FINISHED' || status.status === 'PUBLISHED') {
      return status;
    }

    if (status.status === 'ERROR' || status.status === 'EXPIRED') {
      throw new ThreadsPublishError(
        `container ${status.id} is ${status.status}` +
        (status.error_message === undefined ? '' : `: ${status.error_message}`),
      );
    }

    if (elapsed + intervalMs >= timeoutMs) {
      throw new ThreadsContainerTimeout(
        `container ${status.id} still ${status.status} after ${Math.round(elapsed / 1000)}s`,
      );
    }

    await sleep(intervalMs);
  }
}

/** Publishes a finished container. There is no draft state: this is live. */
export async function publishContainer(params: {
  userId: string;
  accessToken: string;
  containerId: string;
}): Promise<string> {
  const body = new URLSearchParams({
    creation_id:  params.containerId,
    access_token: params.accessToken,
  });

  const res = await fetch(publishUrl(params.userId), {
    method:  'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });

  return ContainerSchema.parse(await readOrThrow(res, 'publishing the container')).id;
}
