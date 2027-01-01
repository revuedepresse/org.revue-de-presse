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
  'humanite.fr': {
    username: 'lhumanitefr',
    verified: true,
    evidence: 'https://www.threads.com/@lhumanitefr',
    confirmedOn: '2027-01-01',
  },
  'liberation.fr': {
    username: 'liberationfr',
    verified: true,
    evidence: 'https://www.threads.com/@liberationfr',
    confirmedOn: '2027-01-01',
  },
  'franceinfo.fr': {
    username: 'franceinfo',
    verified: true,
    evidence: 'https://www.threads.com/@franceinfo',
    confirmedOn: '2027-01-01',
  },
  'afp.com': {
    username: 'afpfr',
    verified: true,
    evidence: 'https://www.threads.com/@afpfr',
    confirmedOn: '2027-01-01',
  },
  'nytimes.com': {
    username: 'nytimes',
    verified: true,
    evidence: 'https://www.threads.com/@nytimes',
    confirmedOn: '2027-01-01',
  },
  'npr.org': {
    username: 'npr',
    verified: true,
    evidence: 'https://www.threads.com/@npr',
    confirmedOn: '2027-01-01',
  },
  'reporterre.net': {
    username: 'reporterre_media',
    verified: true,
    evidence: 'https://www.threads.com/@reporterre_media',
    confirmedOn: '2027-01-01',
  },
  'basta.media': {
    username: 'basta.media',
    verified: true,
    evidence: 'https://www.threads.com/@basta.media',
    confirmedOn: '2027-01-01',
  },
  'lemediatv.bsky.social': {
    username: 'lemedia_tv',
    verified: true,
    evidence: 'https://www.threads.com/@lemedia_tv',
    confirmedOn: '2027-01-01',
  },
  'lesjours.fr': {
    username: 'lesjoursfr',
    verified: true,
    evidence: 'https://www.threads.com/@lesjoursfr',
    confirmedOn: '2027-01-01',
  },
  'vert.eco': {
    username: 'vert_le_media',
    verified: true,
    evidence: 'https://www.threads.com/@vert_le_media',
    confirmedOn: '2027-01-01',
  },
};
