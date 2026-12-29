import { PUBLISHER_LISTS } from '../sidecar.ts';
import type { PublisherList } from '../sidecar.ts';

/** A publisher that has not ranked lately is still a publisher. */
export const DAYS_SURVEYED = 60;

export const ROSTER_ATTEMPTS = 4;

type Ranked = { screenName: string };

export type RankingReader = {
  fetchTop: (isoDate: string, query: { list: PublisherList; limit: number }) => Promise<Ranked[]>;
};

export function recentDays(today: Date, howMany: number): string[] {
  return Array.from({ length: howMany }, (_, i) =>
    new Date(today.getTime() - (i + 1) * 86_400_000).toISOString().slice(0, 10),
  );
}

export class RankingUnreadable extends Error {
  constructor(
    readonly list: PublisherList,
    readonly day: string,
    options?: { cause?: unknown },
  ) {
    super(`the ${list} ranking for ${day} could not be read`, options);
    this.name = 'RankingUnreadable';
  }
}

async function rankedOn(
  client: RankingReader,
  list: PublisherList,
  day: string,
  limit: number,
  pause: (attempt: number) => Promise<void>,
): Promise<Ranked[]> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= ROSTER_ATTEMPTS; attempt += 1) {
    try {
      return await client.fetchTop(day, { list, limit });
    } catch (error) {
      lastError = error;
      if (attempt < ROSTER_ATTEMPTS) await pause(attempt);
    }
  }
  throw new RankingUnreadable(list, day, { cause: lastError });
}

export async function rankedRoster(
  client: RankingReader,
  today: Date,
  limit: number,
  pause: (attempt: number) => Promise<void> = (attempt) =>
    new Promise((done) => setTimeout(done, 500 * 2 ** (attempt - 1))),
): Promise<string[]> {
  const members = new Set<string>();
  for (const list of PUBLISHER_LISTS) {
    for (const day of recentDays(today, DAYS_SURVEYED)) {
      for (const ranked of await rankedOn(client, list, day, limit, pause)) {
        members.add(ranked.screenName);
      }
    }
  }
  return [...members];
}
