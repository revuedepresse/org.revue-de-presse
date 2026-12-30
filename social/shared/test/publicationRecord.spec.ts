import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  PublicationRecordError,
  alreadyPublished,
  recordPublication,
} from '../src/publicationRecord.ts';

describe('what a channel has already sent out', () => {
  let directory: string;
  let path: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'publication-record-'));
    path = join(directory, 'published.json');
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('says nothing has gone out when it has never been written to', async () => {
    expect(await alreadyPublished(path, { channel: 'tiktok', list: 'fr', date: '2026-12-29' })).toBe(false);
  });

  it('says a day has gone out once it is recorded', async () => {
    await recordPublication(path, { channel: 'tiktok', list: 'fr', date: '2026-12-29' }, 'publish-id-1');

    expect(await alreadyPublished(path, { channel: 'tiktok', list: 'fr', date: '2026-12-29' })).toBe(true);
  });

  it('keeps each channel, list and day apart', async () => {
    await recordPublication(path, { channel: 'tiktok', list: 'fr', date: '2026-12-29' }, 'publish-id-1');

    expect(await alreadyPublished(path, { channel: 'linkedin', list: 'fr', date: '2026-12-29' })).toBe(false);
    expect(await alreadyPublished(path, { channel: 'tiktok', list: 'us', date: '2026-12-29' })).toBe(false);
    expect(await alreadyPublished(path, { channel: 'tiktok', list: 'fr', date: '2026-12-30' })).toBe(false);
  });

  it('keeps what the first run recorded when a second one records the same day', async () => {
    await recordPublication(path, { channel: 'tiktok', list: 'fr', date: '2026-12-29' }, 'publish-id-1');
    await recordPublication(path, { channel: 'tiktok', list: 'fr', date: '2026-12-29' }, 'publish-id-2');

    expect(await alreadyPublished(path, { channel: 'tiktok', list: 'fr', date: '2026-12-29' })).toBe(true);
  });

  it('refuses to answer from a file it cannot read, rather than reporting nothing went out', async () => {
    await writeFile(path, 'this is not a record', 'utf8');

    await expect(
      alreadyPublished(path, { channel: 'tiktok', list: 'fr', date: '2026-12-29' }),
    ).rejects.toBeInstanceOf(PublicationRecordError);
  });
});
