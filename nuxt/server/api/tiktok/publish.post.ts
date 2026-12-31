import { stat, readFile } from 'node:fs/promises';
import { askedFromOurPages } from '../../utils/same-origin';
import { failureOf } from '../../utils/upstream';
import { join } from 'node:path';
import { fetchCreatorInfo, SCOPE_HINT, TIKTOK_ENDPOINTS, TikTokUpstreamError } from '../../utils/tiktok';
import { getTikTokAccessToken, TikTokAuthUnavailable } from '../../utils/tiktokToken';
import { logger } from '../../utils/logger';
import { isPrivacyLevel, type PrivacyLevel } from '../../../utils/tiktok';

const log = logger.child({ route: '/api/tiktok/publish' });

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type PublishBody = {
  date: string;
  caption: string;
  privacyLevel: PrivacyLevel;
  disableComment: boolean;
  disableDuet: boolean;
  disableStitch: boolean;
  commercialContent: boolean;
  yourBrand: boolean;
  brandedContent: boolean;
};

type PublishResult = { publishId: string; mode: 'direct' | 'inbox' };

export default defineEventHandler(async (event): Promise<PublishResult> => {
  const contentType = (getHeader(event, 'content-type') ?? '').toLowerCase();
  if (!contentType.startsWith('application/json')) {
    throw createError({
      statusCode: 415,
      statusMessage: 'Cette route n’accepte que application/json.',
    });
  }

  if (!askedFromOurPages((name) => getHeader(event, name))) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Publication refusée : requête hors de la page studio.',
    });
  }

  const body = (await readBody(event)) as Partial<PublishBody> | undefined;

  if (!body || !isPrivacyLevel(body.privacyLevel)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Choisissez qui peut voir cette publication avant de publier.',
    });
  }
  if (typeof body.date !== 'string' || !DATE_PATTERN.test(body.date)) {
    throw createError({ statusCode: 400, statusMessage: 'Date attendue au format AAAA-MM-JJ.' });
  }

  const commercial = body.commercialContent === true;
  const brandedContent = commercial && body.brandedContent === true;
  const yourBrand = commercial && body.yourBrand === true;

  if (commercial && !brandedContent && !yourBrand) {
    throw createError({
      statusCode: 400,
      statusMessage:
        'Indiquez s’il s’agit de votre marque ou d’un contenu sponsorisé avant de publier.',
    });
  }

  if (brandedContent && body.privacyLevel === 'SELF_ONLY') {
    throw createError({
      statusCode: 400,
      statusMessage:
        'Un contenu sponsorisé ne peut pas être publié en « Moi uniquement » : choisissez une autre visibilité.',
    });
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

  let creator;
  try {
    creator = await fetchCreatorInfo(accessToken);
  } catch (error) {
    if (error instanceof TikTokUpstreamError) {
      if (error.upstreamStatus === 401) {
        throw createError({ statusCode: 401, statusMessage: SCOPE_HINT });
      }
      throw createError({ statusCode: 502, statusMessage: error.message });
    }
    throw error;
  }

  if (!creator.privacyLevelOptions.includes(body.privacyLevel)) {
    throw createError({
      statusCode: 400,
      statusMessage: `Ce compte n'autorise pas la visibilité « ${body.privacyLevel} ».`,
    });
  }

  const renderDir = (useRuntimeConfig().tiktokRenderDir as string) || '';
  const videoPath = join(renderDir, `${body.date}.mp4`);

  let size: number;
  try {
    size = (await stat(videoPath)).size;
  } catch {
    throw createError({
      statusCode: 404,
      statusMessage: `Aucune vidéo rendue pour le ${body.date}.`,
    });
  }

  const postInfo = {
    title: body.caption ?? '',
    privacy_level: body.privacyLevel,
    disable_comment: body.disableComment === true || creator.commentDisabled,
    disable_duet: body.disableDuet === true || creator.duetDisabled,
    disable_stitch: body.disableStitch === true || creator.stitchDisabled,
    brand_organic_toggle: yourBrand,
    brand_content_toggle: brandedContent,
  };

  type InitResponse = {
    data?: { publish_id?: string; upload_url?: string };
    error?: { code?: string; message?: string };
  };

  let init: InitResponse;
  try {
    init = await $fetch<InitResponse>(TIKTOK_ENDPOINTS.directInit, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json; charset=UTF-8',
      },
      body: {
        post_info: postInfo,
        source_info: {
          source: 'FILE_UPLOAD',
          video_size: size,
          chunk_size: size,
          total_chunk_count: 1,
        },
      },
    });
  } catch (error) {
    const upstream = (error as { data?: { error?: { code?: string; message?: string } } }).data;
    const code = upstream?.error?.code;

    if (code === 'unaudited_client_can_only_post_to_private_accounts') {
      log.warn({ date: body.date }, 'direct post not permitted; delivering to inbox');

      return deliverToInbox(accessToken, videoPath, size);
    }
    // The code TikTok answers is a machine word, safe to show; its free-text
    // message stays in the log, not in the answer.
    const detail = code ?? failureOf(error);
    log.warn({ err: failureOf(error), upstream: upstream?.error }, 'direct init failed');
    throw createError({
      statusCode: 502,
      statusMessage: `TikTok n'a pas accepté la demande de publication ; rien n'a été envoyé (${detail}).`,
    });
  }

  const code = init.error?.code;
  if ((code && code !== 'ok') || !init.data?.publish_id || !init.data?.upload_url) {
    log.warn({ err: code }, 'direct init refused');
    throw createError({
      statusCode: 502,
      statusMessage: `TikTok a refusé la publication (${code ?? 'réponse incomplète'}).`,
    });
  }

  await uploadVideo(init.data.upload_url, videoPath, size);

  log.info({ publishId: init.data.publish_id, date: body.date }, 'submitted to tiktok');

  return { publishId: init.data.publish_id, mode: 'direct' };
});

async function deliverToInbox(
  accessToken: string,
  videoPath: string,
  size: number,
): Promise<PublishResult> {
  let init: { data?: { publish_id?: string; upload_url?: string } };
  try {
    init = await $fetch(TIKTOK_ENDPOINTS.inboxInit, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json; charset=UTF-8',
      },
      body: {
        source_info: {
          source: 'FILE_UPLOAD',
          video_size: size,
          chunk_size: size,
          total_chunk_count: 1,
        },
      },
    });
  } catch (error) {
    throw createError({
      statusCode: 502,
      statusMessage: `Envoi du brouillon refusé par TikTok (${failureOf(error)}).`,
    });
  }

  if (!init.data?.publish_id || !init.data?.upload_url) {
    throw createError({ statusCode: 502, statusMessage: 'Réponse incomplète de TikTok.' });
  }

  await uploadVideo(init.data.upload_url, videoPath, size);

  log.info({ publishId: init.data.publish_id }, 'delivered to tiktok inbox');

  return { publishId: init.data.publish_id, mode: 'inbox' };
}

async function uploadVideo(uploadUrl: string, videoPath: string, size: number): Promise<void> {
  const bytes = await readFile(videoPath);
  try {
    await $fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'content-type': 'video/mp4',
        'content-range': `bytes 0-${size - 1}/${size}`,
      },
      body: bytes,
    });
  } catch (error) {
    log.warn({ err: failureOf(error) }, 'video upload failed');
    throw createError({
      statusCode: 502,
      statusMessage: `Le téléversement de la vidéo a échoué ; la publication n'aboutira pas (${failureOf(error)}).`,
    });
  }
}
