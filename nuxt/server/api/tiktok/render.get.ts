import { createReadStream, type ReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const RANGE_PATTERN = /^bytes=(\d*)-(\d*)$/;

// A range response never carries more than this many bytes: the caller asks
// for a window, not the whole file.
const MAX_RANGE_BYTES = 8 * 1024 * 1024;

export default defineEventHandler(async (event): Promise<ReadStream> => {
  const date = (getQuery(event).date as string | undefined) ?? '';
  if (!DATE_PATTERN.test(date)) {
    throw createError({ statusCode: 400, statusMessage: 'Date attendue au format AAAA-MM-JJ.' });
  }

  const renderDir = (useRuntimeConfig().tiktokRenderDir as string) || '';
  const videoPath = join(renderDir, `${date}.mp4`);

  let size: number;
  try {
    size = (await stat(videoPath)).size;
  } catch {
    throw createError({ statusCode: 404, statusMessage: `Aucune vidéo rendue pour le ${date}.` });
  }

  setHeader(event, 'content-type', 'video/mp4');
  setHeader(event, 'accept-ranges', 'bytes');
  setHeader(event, 'cache-control', 'no-store');

  const requested = parseRange(getHeader(event, 'range'), size);
  if (requested === 'unsatisfiable') {
    setHeader(event, 'content-range', `bytes */${size}`);
    throw createError({ statusCode: 416, statusMessage: 'Plage demandée hors du fichier.' });
  }

  const start = requested?.start ?? 0;
  let end = requested?.end ?? size - 1;
  if (requested && end - start + 1 > MAX_RANGE_BYTES) {
    end = start + MAX_RANGE_BYTES - 1;
  }
  const length = end - start + 1;

  if (requested) {
    setResponseStatus(event, 206);
    setHeader(event, 'content-range', `bytes ${start}-${end}/${size}`);
  }
  setHeader(event, 'content-length', length);

  const file = createReadStream(videoPath, { start, end: Math.max(start, end) });
  event.node.res.once('close', () => file.destroy());

  return file;
});

type Range = { start: number; end: number };

function parseRange(header: string | undefined, size: number): Range | 'unsatisfiable' | null {
  if (!header) {
    return null;
  }

  const match = RANGE_PATTERN.exec(header.trim());
  if (!match) {
    return null;
  }

  const [, rawStart, rawEnd] = match;

  if (rawStart === '') {
    const suffix = Number(rawEnd);
    if (!rawEnd || suffix <= 0) {
      return 'unsatisfiable';
    }
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }

  const start = Number(rawStart);
  if (start >= size) {
    return 'unsatisfiable';
  }

  const end = rawEnd === '' ? size - 1 : Math.min(Number(rawEnd), size - 1);

  return end < start ? 'unsatisfiable' : { start, end };
}
