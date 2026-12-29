import { TIKTOK_ENDPOINTS, TikTokUpstreamError } from '../../utils/tiktok';
import { messageOf } from '../../utils/upstream';
import { logger } from '../../utils/logger';
import { getTikTokAccessToken, TikTokAuthUnavailable } from '../../utils/tiktokToken';

const log = logger.child({ route: '/api/tiktok/status' });

type StatusResult = {
  status: string;
  failReason?: string;
  uploadedBytes?: number;
  postIds?: string[];
};

export default defineEventHandler(async (event): Promise<StatusResult> => {
  const publishId = (getQuery(event).publishId as string | undefined) ?? '';
  if (!publishId) {
    throw createError({ statusCode: 400, statusMessage: 'publishId is required' });
  }

  let accessToken: string;
  try {
    accessToken = await getTikTokAccessToken();
  } catch (error) {
    if (error instanceof TikTokAuthUnavailable) {
      throw createError({
        statusCode: 401,
        statusMessage: `TikTok authorisation unavailable — run \`make tiktok-bootstrap\` (${error.message})`,
      });
    }
    throw error;
  }

  type StatusPayload = {
    data?: {
      status?: string;
      fail_reason?: string;
      publicaly_available_post_id?: string[];
    uploaded_bytes?: number;
    };
    error?: { code?: string; message?: string };
  };

  let payload: StatusPayload;
  try {
    payload = await $fetch<StatusPayload>(TIKTOK_ENDPOINTS.publishStatus, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json; charset=UTF-8',
      },
      body: { publish_id: publishId },
    });
  } catch (error) {
    log.warn({ err: (messageOf(error) ?? 'unknown error'), publishId }, 'status fetch failed');
    throw createError({
      statusCode: 502,
      statusMessage: `Statut indisponible pour le moment (${(messageOf(error) ?? 'unknown error')}).`,
    });
  }

  const code = payload.error?.code;
  if (code && code !== 'ok') {
    throw createError({ statusCode: 502, statusMessage: `status/fetch refused: ${code}` });
  }

  const result: StatusResult = { status: payload.data?.status ?? 'UNKNOWN' };
  if (payload.data?.fail_reason) {
    result.failReason = payload.data.fail_reason;
  }

  if (typeof payload.data?.uploaded_bytes === 'number') {
    result.uploadedBytes = payload.data.uploaded_bytes;
  }
  if (payload.data?.publicaly_available_post_id?.length) {
    result.postIds = payload.data.publicaly_available_post_id;
  }

  return result;
});
