import type { MentionedAccount } from '@revue-de-presse/social-shared/mentionedAccount';

/** Threads accounts vetted from what they publish, for outlets whose own pages may not settle it. */
export const THREADS_ACCOUNTS: Record<string, MentionedAccount> = {
  'artefr.bsky.social': {
    username: 'artefr',
    verified: true,
    evidence: 'https://www.arte.tv/fr/',
    lastPostedOn: '2026-12-28',
    confirmedOn: '2026-12-31',
  },
  'wsj.com': {
    username: 'wsj',
    verified: true,
    evidence: 'https://www.threads.com/@wsj',
    lastPostedOn: '2026-12-31',
    confirmedOn: '2026-12-31',
  },
  'washingtonpost.com': {
    username: 'washingtonpost',
    verified: true,
    evidence: 'https://www.threads.com/@washingtonpost',
    lastPostedOn: '2026-12-31',
    confirmedOn: '2026-12-31',
  },
  'thehill.com': {
    username: 'thehill',
    verified: true,
    evidence: 'https://www.threads.com/@thehill',
    lastPostedOn: '2026-12-24',
    confirmedOn: '2026-12-31',
  },
  'miamiherald.com': {
    username: 'miamiherald',
    verified: true,
    evidence: 'https://www.threads.com/@miamiherald',
    lastPostedOn: '2026-12-31',
    confirmedOn: '2026-12-31',
  },
};
