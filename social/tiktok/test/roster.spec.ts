import { describe, expect, it } from 'vitest';
import {
  DAYS_SURVEYED,
  RankingUnreadable,
  ROSTER_ATTEMPTS,
  rankedRoster,
  recentDays,
} from '../src/vetting/roster.ts';
import { PUBLISHER_LISTS } from '../src/types.ts';

const noPause = async (): Promise<void> => {};

describe('rankedRoster', () => {
  it('surveys every list over the whole window', async () => {
    const asked: string[] = [];
    const roster = await rankedRoster(
      {
        fetchTop: async (day, { list }) => {
          asked.push(`${list}/${day}`);
          return [{ screenName: `${list}.bsky.social` }];
        },
      },
      new Date('2026-12-28T12:00:00Z'),
      10,
      noPause,
    );

    expect(asked).toHaveLength(PUBLISHER_LISTS.length * DAYS_SURVEYED);
    expect(roster.sort()).toEqual(PUBLISHER_LISTS.map((l) => `${l}.bsky.social`).sort());
  });

  it('keeps a publisher that ranked on a single day of the window', async () => {
    const theOneDay = recentDays(new Date('2026-12-28T12:00:00Z'), DAYS_SURVEYED)[41];
    const roster = await rankedRoster(
      {
        fetchTop: async (day) => (day === theOneDay ? [{ screenName: 'lesnnews.bsky.social' }] : []),
      },
      new Date('2026-12-28T12:00:00Z'),
      10,
      noPause,
    );

    expect(roster).toEqual(['lesnnews.bsky.social']);
  });

  it('retries a day the API refuses, and keeps whoever ranked on it', async () => {
    let refusals = 0;
    const roster = await rankedRoster(
      {
        fetchTop: async () => {
          refusals += 1;
          if (refusals <= ROSTER_ATTEMPTS - 1) throw new Error('429');
          return [{ screenName: 'lesnnews.bsky.social' }];
        },
      },
      new Date('2026-12-28T12:00:00Z'),
      10,
      noPause,
    );

    expect(roster).toContain('lesnnews.bsky.social');
  });

  it('refuses to report a roster when a day cannot be read at all', async () => {
    await expect(
      rankedRoster({ fetchTop: async () => { throw new Error('429'); } }, new Date(), 10, noPause),
    ).rejects.toBeInstanceOf(RankingUnreadable);
  });
});
