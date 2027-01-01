// Keeps the faults pages report.
//
// Where NUXT_ISSUE_LOG names a file, one JSON object per line, appended, so
// `tail -f` reads it as it arrives. Where readers report, in the server's own
// log and nowhere else: nothing here calls the API or waits on anything.
// Where neither is set, the route is not there.

import { createHash } from 'node:crypto';
import { appendFile, stat } from 'node:fs/promises';
import {
  FROM_READERS,
  MOST_LOGGED,
  MOST_REPORTED,
  budgetOf,
  issueReceived,
  patternOf,
  readerIssue,
} from '../../utils/issue-report';
import { logger } from '../utils/logger';
import { askedFromOurPages } from '../utils/same-origin';

const budget = budgetOf({ most: 30, each: 3, stretch: 60_000 });

const fingerprintOf = (pattern: string): string =>
  createHash('sha256').update(pattern).digest('hex').slice(0, 12);

const sizeOf = async (path: string): Promise<number> => {
  try {
    return (await stat(path)).size;
  } catch {
    return 0;
  }
};

export default defineEventHandler(async (event) => {
  const { issueLog: log, public: shared } = useRuntimeConfig(event);
  const fromReaders = !log && shared.issueCollector === FROM_READERS;
  if (!log && !fromReaders) {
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

  if (fromReaders) {
    // A page of another site cannot send this type without asking first.
    if (!/^application\/json\b/i.test(getHeader(event, 'content-type') ?? '')) {
      throw createError({ statusCode: 415, statusMessage: 'JSON expected' });
    }
    if (budget.isSpent(Date.now())) {
      throw createError({ statusCode: 429, statusMessage: 'Too many reports' });
    }
  }

  const issue = issueReceived(await readBody<unknown>(event));
  if (issue === undefined) {
    throw createError({ statusCode: 400, statusMessage: 'Report expected' });
  }
  if (fromReaders) {
    const host = getHeader(event, 'x-forwarded-host') ?? getHeader(event, 'host') ?? '';
    const pageError = readerIssue(issue, host);
    if (pageError === undefined) {
      throw createError({ statusCode: 400, statusMessage: 'Report expected' });
    }
    const fingerprint = fingerprintOf(patternOf(pageError));
    const taken = budget.take(fingerprint, Date.now());
    if (taken === 'refused') {
      throw createError({ statusCode: 429, statusMessage: 'Too many reports' });
    }
    logger.error({ pageError: { fingerprint, ...pageError } }, 'page error');
    if (taken === 'last') logger.warn('page errors at their limit, more this minute are dropped');
    setResponseStatus(event, 204);
    return null;
  }
  if ((await sizeOf(log)) >= MOST_LOGGED) {
    throw createError({ statusCode: 507, statusMessage: 'Log full' });
  }

  await appendFile(log, `${JSON.stringify({ ...issue, seenAt: new Date().toISOString() })}\n`);
  setResponseStatus(event, 204);
  return null;
});
