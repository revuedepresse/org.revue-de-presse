
import { isPrivacyLevel, type CreatorInfo } from '../../utils/tiktok';
import { messageOf } from './upstream';

export const TIKTOK_ENDPOINTS = {
  oauthToken: 'https://open.tiktokapis.com/v2/oauth/token/',
  creatorInfo: 'https://open.tiktokapis.com/v2/post/publish/creator_info/query/',
  directInit: 'https://open.tiktokapis.com/v2/post/publish/video/init/',
  inboxInit: 'https://open.tiktokapis.com/v2/post/publish/inbox/video/init/',
  publishStatus: 'https://open.tiktokapis.com/v2/post/publish/status/fetch/',
} as const;

export const SCOPE_HINT =
  'TikTok a refusé le jeton : cette autorisation ne couvre pas video.publish. Relancez `make tiktok-bootstrap` avec TIKTOK_SCOPES=user.info.basic,video.upload,video.publish.';

export class TikTokUpstreamError extends Error {
  readonly upstreamStatus?: number;

  constructor(message: string, upstreamStatus?: number) {
    super(message);
    this.name = 'TikTokUpstreamError';
    this.upstreamStatus = upstreamStatus;
  }
}

function statusOf(error: unknown): number | undefined {
  const candidate = error as { statusCode?: number; status?: number; response?: { status?: number } };

  return candidate?.statusCode ?? candidate?.status ?? candidate?.response?.status;
}

type CreatorInfoPayload = {
  data?: {
    creator_nickname?: string;
    creator_username?: string;
    creator_avatar_url?: string | null;
    privacy_level_options?: unknown[];
    comment_disabled?: boolean;
    duet_disabled?: boolean;
    stitch_disabled?: boolean;
    max_video_post_duration_sec?: number;
  };
  error?: { code?: string; message?: string };
};

export async function fetchCreatorInfo(accessToken: string): Promise<CreatorInfo> {
  let payload: CreatorInfoPayload;
  try {
    payload = await $fetch<CreatorInfoPayload>(TIKTOK_ENDPOINTS.creatorInfo, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json; charset=UTF-8',
      },
    });
  } catch (error) {
    throw new TikTokUpstreamError(
      `creator_info/query failed: ${(messageOf(error) ?? 'unknown error')}`,
      statusOf(error),
    );
  }

  const code = payload.error?.code;
  if (code && code !== 'ok') {
    throw new TikTokUpstreamError(`creator_info/query refused: ${code}`);
  }

  const data = payload.data;
  if (!data || typeof data.creator_nickname !== 'string') {
    throw new TikTokUpstreamError('creator_info/query returned no creator');
  }

  return {
    nickname: data.creator_nickname,
    username: data.creator_username ?? null,
    avatarUrl: data.creator_avatar_url ?? null,
    privacyLevelOptions: (data.privacy_level_options ?? []).filter(isPrivacyLevel),
    commentDisabled: data.comment_disabled === true,
    duetDisabled: data.duet_disabled === true,
    stitchDisabled: data.stitch_disabled === true,
    maxVideoPostDurationSec: data.max_video_post_duration_sec ?? 0,
  };
}
