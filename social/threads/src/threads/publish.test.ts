import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createTextContainer,
  createVideoContainer,
  publishContainer,
  waitForContainer,
  ThreadsContainerTimeout,
  ThreadsPublishError,
} from './publish.ts';

const TOKEN = 'tok';
const USER = '42';

function respondWith(bodies: unknown[]): void {
  let at = 0;
  vi.stubGlobal('fetch', vi.fn(async () => {
    const body = bodies[Math.min(at, bodies.length - 1)];
    at += 1;

    return new Response(JSON.stringify(body), { status: 200 });
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe('createVideoContainer', () => {
  it('asks for a VIDEO container and returns its id', async () => {
    respondWith([{ id: 'c1' }]);

    await expect(createVideoContainer({
      userId: USER, accessToken: TOKEN, videoUrl: 'https://example.org/v.mp4', text: 'hi',
    })).resolves.toBe('c1');

    const [, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    const sent = new URLSearchParams(init.body as string);
    expect(sent.get('media_type')).toBe('VIDEO');
    expect(sent.get('video_url')).toBe('https://example.org/v.mp4');
    expect(sent.get('text')).toBe('hi');
  });

  it('omits an empty caption rather than sending a blank one', async () => {
    respondWith([{ id: 'c1' }]);
    await createVideoContainer({ userId: USER, accessToken: TOKEN, videoUrl: 'https://e.org/v.mp4', text: '' });

    const [, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(new URLSearchParams(init.body as string).has('text')).toBe(false);
  });

  // Meta answers some failures with HTTP 200 and an error body.
  it('treats an error body as a failure even on HTTP 200', async () => {
    respondWith([{ error: { message: 'Invalid video_url', code: 100 } }]);

    await expect(createVideoContainer({
      userId: USER, accessToken: TOKEN, videoUrl: 'https://e.org/v.mp4',
    })).rejects.toThrow(/Invalid video_url \(code 100\)/);
  });
});

describe('createTextContainer', () => {
  const sent = (): URLSearchParams =>
    new URLSearchParams((vi.mocked(fetch).mock.calls[0] as [string, RequestInit])[1].body as string);

  it('replies to a post and carries the topic tag', async () => {
    respondWith([{ id: 'c1' }]);
    await createTextContainer({ userId: USER, accessToken: TOKEN, text: 'hi', replyToId: 'p0', topicTag: 'Tag' });

    expect(sent().get('reply_to_id')).toBe('p0');
    expect(sent().get('topic_tag')).toBe('Tag');
  });

  it('sends neither when not asked to', async () => {
    respondWith([{ id: 'c1' }]);
    await createTextContainer({ userId: USER, accessToken: TOKEN, text: 'hi' });

    expect(sent().has('reply_to_id')).toBe(false);
    expect(sent().has('topic_tag')).toBe(false);
  });

  it('carries the topic tag on a video container too', async () => {
    respondWith([{ id: 'c1' }]);
    await createVideoContainer({ userId: USER, accessToken: TOKEN, videoUrl: 'https://e.org/v.mp4', topicTag: 'Tag' });

    expect(sent().get('topic_tag')).toBe('Tag');
  });
});

describe('waitForContainer', () => {
  it('returns once the container is FINISHED', async () => {
    respondWith([
      { id: 'c1', status: 'IN_PROGRESS' },
      { id: 'c1', status: 'FINISHED' },
    ]);

    const seen: string[] = [];
    const got = await waitForContainer({
      containerId: 'c1', accessToken: TOKEN, intervalMs: 1,
      onPoll: (s) => seen.push(s.status),
    });

    expect(got.status).toBe('FINISHED');
    expect(seen).toEqual(['IN_PROGRESS', 'FINISHED']);
  });

  it('reports the download failure Meta only discloses after the container exists', async () => {
    respondWith([{ id: 'c1', status: 'ERROR', error_message: 'FAILED_DOWNLOADING_VIDEO' }]);

    await expect(waitForContainer({ containerId: 'c1', accessToken: TOKEN, intervalMs: 1 }))
      .rejects.toThrow(/is ERROR: FAILED_DOWNLOADING_VIDEO/);
  });

  it('gives up on a container that never finishes, and says so distinctly', async () => {
    respondWith([{ id: 'c1', status: 'IN_PROGRESS' }]);

    await expect(waitForContainer({
      containerId: 'c1', accessToken: TOKEN, intervalMs: 1, timeoutMs: 5,
    })).rejects.toBeInstanceOf(ThreadsContainerTimeout);
  });

  it('treats EXPIRED as terminal', async () => {
    respondWith([{ id: 'c1', status: 'EXPIRED' }]);

    await expect(waitForContainer({ containerId: 'c1', accessToken: TOKEN, intervalMs: 1 }))
      .rejects.toBeInstanceOf(ThreadsPublishError);
  });
});

describe('publishContainer', () => {
  it('posts the creation id and returns the published post id', async () => {
    respondWith([{ id: 'p1' }]);

    await expect(publishContainer({ userId: USER, accessToken: TOKEN, containerId: 'c1' }))
      .resolves.toBe('p1');

    const [, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(new URLSearchParams(init.body as string).get('creation_id')).toBe('c1');
  });
});
