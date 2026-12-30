import type { PublisherList } from '@revue-de-presse/social-shared/sidecar';

import type {
  createTextContainer,
  createVideoContainer,
  publishContainer,
  waitForContainer,
} from '../threads/publish.ts';
import type { Lock } from './lock.ts';
import { defaultLock } from './locks.ts';
import type { ThreadPost } from './renderThread.ts';
import type { StateStore } from './stateStore.ts';
import { defaultStateStore } from './stateStores.ts';

export { ThreadLocked } from './lock.ts';

export class ThreadAlreadyPublished extends Error {
  constructor(date: string, list: PublisherList) {
    super(`the ${list} thread of ${date} is already published`);
    this.name = 'ThreadAlreadyPublished';
  }
}

export class InvalidThread extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidThread';
  }
}

export type PublishThreadDeps = {
  // Every run for a day and list must be given the same file: another one posts again.
  statePath: string;
  date: string;
  list: PublisherList;
  userId: string;
  accessToken: string;
  createVideoContainer: typeof createVideoContainer;
  createTextContainer: typeof createTextContainer;
  waitForContainer: typeof waitForContainer;
  publishContainer: typeof publishContainer;
  lock?: Lock;
  stateStore?: StateStore;
};

async function createFinishedContainer(
  post: ThreadPost,
  replyToId: string | undefined,
  deps: PublishThreadDeps,
): Promise<string> {
  const { userId, accessToken } = deps;
  const { text, topicTag, videoUrl } = post;
  const containerId = videoUrl === undefined
    ? await deps.createTextContainer({ userId, accessToken, text, topicTag, replyToId })
    : await deps.createVideoContainer({ userId, accessToken, text, topicTag, videoUrl });
  await deps.waitForContainer({ containerId, accessToken });

  return containerId;
}

async function publishRemaining(
  posts: readonly ThreadPost[],
  deps: PublishThreadDeps,
  assertHeld: () => Promise<void>,
): Promise<string[]> {
  const { statePath, date, list, userId, accessToken } = deps;
  const store = deps.stateStore ?? defaultStateStore;
  const record = await store.readThreadRecord(statePath, date, list);
  if (record !== null && record.completedAt !== null) {
    throw new ThreadAlreadyPublished(date, list);
  }

  const postIds: string[] = [];
  for (const [index, post] of posts.entries()) {
    const entry = record?.entries.find((known) => known.index === index);
    if (entry !== undefined && entry.postId !== null) {
      postIds.push(entry.postId);
      continue;
    }

    let containerId = entry?.containerId;
    if (containerId === undefined) {
      containerId = await createFinishedContainer(post, postIds.at(-1), deps);
      await assertHeld();
      // Deliberately before the publish: republishing this container cannot post twice, a new one can.
      await store.rememberContainer(statePath, date, list, index, containerId);
    }

    await assertHeld();

    const postId = await deps.publishContainer({ userId, accessToken, containerId });
    await store.rememberPost(statePath, date, list, index, postId);
    postIds.push(postId);
  }

  await store.rememberCompletion(statePath, date, list);

  return postIds;
}

/** Publishes the thread, or what remains of it. Returns the post ids, root first. */
export async function publishThread(posts: readonly ThreadPost[], deps: PublishThreadDeps): Promise<string[]> {
  if (posts.length === 0) throw new InvalidThread('a thread needs at least one post');
  // A video container takes no reply_to_id: below the root it would publish detached.
  if (posts.slice(1).some((post) => post.videoUrl !== undefined)) {
    throw new InvalidThread('only the root may carry a video');
  }

  const lock = deps.lock ?? defaultLock;
  return lock.withLock(`${deps.statePath}.lock`, (assertHeld) => publishRemaining(posts, deps, assertHeld));
}
