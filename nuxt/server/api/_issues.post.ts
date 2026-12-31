// Writes a page's own fault reports to the file the collector tails.
//
// Only where NUXT_ISSUE_LOG names one: unset, the route is not there. One
// JSON object per line, appended, so `tail -f` reads it as it arrives.

import { appendFile, stat } from 'node:fs/promises';
import { MOST_LOGGED, MOST_REPORTED, issueReceived } from '../../utils/issue-report';
import { askedFromOurPages } from '../utils/same-origin';

const sizeOf = async (path: string): Promise<number> => {
  try {
    return (await stat(path)).size;
  } catch {
    return 0;
  }
};

export default defineEventHandler(async (event) => {
  const log = useRuntimeConfig(event).issueLog;
  if (!log) {
    throw createError({ statusCode: 404, statusMessage: 'No collector' });
  }
  if (!askedFromOurPages((name) => getHeader(event, name))) {
    throw createError({ statusCode: 403, statusMessage: 'Not from our pages' });
  }

  const length = Number(getHeader(event, 'content-length') ?? NaN);
  if (!Number.isInteger(length)) {
    throw createError({ statusCode: 411, statusMessage: 'Length required' });
  }
  if (length > MOST_REPORTED) {
    throw createError({ statusCode: 413, statusMessage: 'Report too long' });
  }

  const issue = issueReceived(await readBody<unknown>(event));
  if (issue === undefined) {
    throw createError({ statusCode: 400, statusMessage: 'Report expected' });
  }
  if ((await sizeOf(log)) >= MOST_LOGGED) {
    throw createError({ statusCode: 507, statusMessage: 'Log full' });
  }

  await appendFile(log, `${JSON.stringify({ ...issue, seenAt: new Date().toISOString() })}\n`);
  setResponseStatus(event, 204);
  return null;
});
