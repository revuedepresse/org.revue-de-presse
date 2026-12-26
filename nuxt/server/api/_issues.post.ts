// Writes a page's own fault reports to the file the collector tails.
//
// Only where NUXT_ISSUE_LOG names one: unset, the route is not there. One
// JSON object per line, appended, so `tail -f` reads it as it arrives.

import { appendFile } from 'node:fs/promises';
import type { Issue } from '../../utils/issue-report';

export default defineEventHandler(async (event) => {
  const log = useRuntimeConfig(event).issueLog;
  if (!log) {
    throw createError({ statusCode: 404, statusMessage: 'No collector' });
  }

  const issue = await readBody<Issue>(event);
  await appendFile(log, `${JSON.stringify({ ...issue, seenAt: new Date().toISOString() })}\n`);
  setResponseStatus(event, 204);
  return null;
});
