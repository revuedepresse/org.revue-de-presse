import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/** What a stubbed pipeline hands back: the calls it will answer. */
type Pipeline = Record<string, unknown>;

import { tokenFile } from '../../../test/token-file';
import { handingNothing, callsOf, handing, serverGlobals, type FetchCall, type Handler, type StubEvent, type UpstreamError } from '../../../test/nitro';

const TIKTOK_PAYLOAD = {
  data: {
    creator_nickname: 'Revue de presse',
    creator_avatar_url: 'https://cdn.example.test/avatar.jpg',
    creator_username: 'revue_2_presse',
    privacy_level_options: ['PUBLIC_TO_EVERYONE', 'FOLLOWER_OF_CREATOR', 'SELF_ONLY'],
    comment_disabled: false,
    duet_disabled: true,
    stitch_disabled: true,
    max_video_post_duration_sec: 600,
  },
};

beforeEach(() => {
  vi.resetModules();
  serverGlobals.useRuntimeConfig = () => ({
    tiktokClientKey: 'awh4test',
    tiktokClientSecret: 'secret',
    tiktokTokenFile: tokenFile(),
  });
  serverGlobals.defineEventHandler = <T,>(handler: Handler<T>) => handler;
  serverGlobals.createError = (e: { statusCode?: number; statusMessage?: string }) => Object.assign(new Error(e.statusMessage ?? 'err'), e);
});

afterEach(() => {
  delete serverGlobals.useRuntimeConfig;
  delete serverGlobals.defineEventHandler;
  delete serverGlobals.createError;
  delete serverGlobals.$fetch;
});

function stubFetch(creatorInfoResult: unknown): Pipeline {
  return vi
    .fn()
    .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
    .mockImplementationOnce(() =>
      creatorInfoResult instanceof Error
        ? Promise.reject(creatorInfoResult)
        : Promise.resolve(creatorInfoResult),
    );
}

describe('GET /api/tiktok/creator-info', () => {
  it('maps the TikTok payload onto CreatorInfo', async () => {
    serverGlobals.$fetch = stubFetch(TIKTOK_PAYLOAD);

    const handler = (await import('./creator-info.get')).default;
    const info = await handingNothing(handler);

    expect(info).toEqual({
      nickname: 'Revue de presse',
      username: 'revue_2_presse',
      avatarUrl: 'https://cdn.example.test/avatar.jpg',
      privacyLevelOptions: ['PUBLIC_TO_EVERYONE', 'FOLLOWER_OF_CREATOR', 'SELF_ONLY'],
      commentDisabled: false,
      duetDisabled: true,
      stitchDisabled: true,
      maxVideoPostDurationSec: 600,
    });
  });

  it('passes through only the privacy levels TikTok returned', async () => {
    serverGlobals.$fetch = stubFetch({
      data: {
        ...TIKTOK_PAYLOAD.data,
        privacy_level_options: ['FOLLOWER_OF_CREATOR', 'SELF_ONLY'],
      },
    });

    const handler = (await import('./creator-info.get')).default;
    const info = await handingNothing(handler);

    expect(info.privacyLevelOptions).toEqual(['FOLLOWER_OF_CREATOR', 'SELF_ONLY']);
    expect(info.privacyLevelOptions).not.toContain('PUBLIC_TO_EVERYONE');
  });

  it('drops a privacy level the app cannot render', async () => {
    serverGlobals.$fetch = stubFetch({
      data: {
        ...TIKTOK_PAYLOAD.data,
        privacy_level_options: ['PUBLIC_TO_EVERYONE', 'SOMETHING_NEW'],
      },
    });

    const handler = (await import('./creator-info.get')).default;
    const info = await handingNothing(handler);

    expect(info.privacyLevelOptions).toEqual(['PUBLIC_TO_EVERYONE']);
  });

  it('answers 401 when the refresh token is unusable', async () => {
    serverGlobals.useRuntimeConfig = () => ({
      tiktokClientKey: 'awh4test',
      tiktokClientSecret: 'secret',
      tiktokTokenFile: '',
    });
    serverGlobals.$fetch = vi.fn();

    const handler = (await import('./creator-info.get')).default;

    await expect(handingNothing(handler)).rejects.toMatchObject({
      statusCode: 401,
      statusMessage: expect.stringContaining('tiktok-bootstrap'),
    });
  });

  it('answers 502 when TikTok returns an error object', async () => {
    serverGlobals.$fetch = stubFetch({
      data: {},
      error: { code: 'spam_risk_too_many_posts', message: 'too many posts' },
    });

    const handler = (await import('./creator-info.get')).default;

    await expect(handingNothing(handler)).rejects.toMatchObject({ statusCode: 502 });
  });
});

describe('GET /api/tiktok/creator-info — upstream HTTP failures', () => {
  function rejectCreatorInfo(status: number): Pipeline {
    const error: UpstreamError = new Error(`[POST] "creator_info/query": ${status}`);
    error.statusCode = status;
    return vi
      .fn()
      .mockResolvedValueOnce({ access_token: 'act.granted', expires_in: 3600 })
      .mockRejectedValueOnce(error);
  }

  it('answers 401 naming the missing scope when TikTok rejects the token', async () => {
    serverGlobals.$fetch = rejectCreatorInfo(401);

    const handler = (await import('./creator-info.get')).default;

    await expect(handingNothing(handler)).rejects.toMatchObject({
      statusCode: 401,
      statusMessage: expect.stringContaining('video.publish'),
    });
  });

  it('answers 502 when TikTok fails for another reason', async () => {
    serverGlobals.$fetch = rejectCreatorInfo(503);

    const handler = (await import('./creator-info.get')).default;

    await expect(handingNothing(handler)).rejects.toMatchObject({ statusCode: 502 });
  });
});
