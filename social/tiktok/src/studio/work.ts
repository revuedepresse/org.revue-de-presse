import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { logger as Logger } from '@revue-de-presse/social-shared/logger';
import type { ReadyCard } from './cardPage.ts';
import { fetchPicture, type Card } from './cards.ts';
import type { Jobs } from './jobs.ts';

export type Work = {
  jobs: Jobs;
  render: (cards: readonly ReadyCard[], directory: string) => Promise<string>;
  mayGoOn: () => Promise<boolean>;
  logger: Pick<typeof Logger, 'info' | 'error'>;
  picture?: (url: string) => Promise<string>;
};

const withPictures = (cards: readonly Card[], picture: (url: string) => Promise<string>): Promise<ReadyCard[]> =>
  Promise.all(cards.map(async (card) => ({
    ...card,
    pictures: await Promise.all(card.pictures.map(async ({ url, alt }) => ({ url: await picture(url), alt }))),
  })));

/** Makes the videos that wait, one after the other; answers how many failed. */
export async function work({ jobs, render, mayGoOn, logger, picture = (url) => fetchPicture(url) }: Work): Promise<number> {
  let failed = 0;
  while (await mayGoOn()) {
    const job = await jobs.claim();
    if (job === null) break;

    const directory = await mkdtemp(join(tmpdir(), 'studio-'));
    try {
      const video = await render(await withPictures(job.cards, picture), directory);
      await jobs.deliver(job.id, video);
      logger.info({ job: job.id, cards: job.cards.length }, 'video made');
    } catch (e) {
      failed += 1;
      logger.error({ job: job.id, err: e }, 'video not made');
      await jobs.fail(job.id);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }

  return failed;
}
