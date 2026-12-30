// The publication each advertised address is named after, gathered once when
// the review is built so no page has to rank anything to write its own title.

import type { PublisherListId } from '@revue-de-presse/addresses';
import type { Opened, Period } from './review-addresses';
import type { PublicationRecord } from './topic-publications';
import type { SnapshotRecord } from './year-review';
import { excerptOf, leadingPublicationOf } from './leading-publication';
import { mondayOf } from './weeks';

/** One address's lead: who carried it, and enough of it to read. */
export type Lead = { handle: string; excerpt: string };

/** Every address of one review that names a publication. */
export type YearReviewLeads = Record<string, Lead>;

export type LeadsInput = {
  list: PublisherListId;
  snapshots: readonly { day: string; posts: readonly SnapshotRecord[] }[];
};

export const leadKeyForPeriod = ({ grain, key }: Period): string =>
  `period:${grain}:${key}`;

export const leadKeyForOpened = ({ kind, name }: Opened): string =>
  `opened:${kind}:${name}`;

const asPublication = (record: SnapshotRecord): PublicationRecord => ({
  handle: record.screen_name,
  text: record.text ?? '',
  at: record.date,
  likes: record.likes,
  reposts: record.reposts,
  avatar: record.avatar_url,
});

const weekKeyOf = (day: string): string => {
  const [year, month, date] = day.split('-').map(Number);
  const monday = mondayOf(new Date(year!, (month ?? 1) - 1, date ?? 1));
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
};

const monthKeyOf = (day: string): string => day.slice(0, 7);

export const buildYearReviewLeads = ({ list, snapshots }: LeadsInput): YearReviewLeads => {
  const byPeriod = new Map<string, PublicationRecord[]>();

  // A period is read from every day it holds, in the order the days ran: a
  // reading that counts one feed answers with its head, and the head of a
  // week is the head of its first day rather than of whichever day was
  // gathered first.
  for (const { day, posts } of [...snapshots].sort((a, b) => a.day.localeCompare(b.day))) {
    const written = posts.map(asPublication).filter((post) => post.text.trim() !== '');
    if (written.length === 0) continue;

    for (const key of [
      leadKeyForPeriod({ grain: 'semaine', key: weekKeyOf(day) }),
      leadKeyForPeriod({ grain: 'mois', key: monthKeyOf(day) }),
    ]) {
      byPeriod.set(key, [...(byPeriod.get(key) ?? []), ...written]);
    }
  }

  const leads: YearReviewLeads = {};
  for (const [key, posts] of byPeriod) {
    const led = leadingPublicationOf(posts, { list });
    if (led === undefined) continue;
    leads[key] = { handle: led.handle, excerpt: excerptOf(led) };
  }
  return leads;
};
