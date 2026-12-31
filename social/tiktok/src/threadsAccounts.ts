import type { MentionedAccount } from '@revue-de-presse/social-shared/mentionedAccount';

/** The Threads accounts a person confirmed, for outlets whose own pages do not settle it. */
export const THREADS_ACCOUNTS: Record<string, MentionedAccount> = {
  'artefr.bsky.social': {
    username: 'artefr',
    verified: true,
    evidence: 'https://www.arte.tv/fr/',
    confirmedOn: '2026-12-31',
  },
  'wsj.com': {
    username: 'wsj',
    verified: true,
    evidence: 'https://www.threads.com/@wsj',
    confirmedOn: '2026-12-31',
  },
  'washingtonpost.com': {
    username: 'washingtonpost',
    verified: true,
    evidence: 'https://www.threads.com/@washingtonpost',
    confirmedOn: '2026-12-31',
  },
  'thehill.com': {
    username: 'thehill',
    verified: true,
    evidence: 'https://www.threads.com/@thehill',
    confirmedOn: '2026-12-31',
  },
  'miamiherald.com': {
    username: 'miamiherald',
    verified: true,
    evidence: 'https://www.threads.com/@miamiherald',
    confirmedOn: '2026-12-31',
  },
};
