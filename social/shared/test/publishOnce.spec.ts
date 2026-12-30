import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ALREADY_OUT, publishOnce } from '../src/publishOnce.ts';

describe('a day goes out once', () => {
  let directory: string;
  let path: string;
  const day = { channel: 'tiktok', list: 'fr', date: '2026-12-29' };

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'publish-once-'));
    path = join(directory, 'published.json');
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('publishes when the day has not gone out', async () => {
    const publish = vi.fn(async () => 'publish-id-1');

    const outcome = await publishOnce({ path, what: day, publish });

    expect(outcome).toEqual({ state: 'published', reference: 'publish-id-1' });
    expect(publish).toHaveBeenCalledTimes(1);
  });

  it('does not publish a second time, whatever asks it to', async () => {
    const publish = vi.fn(async () => 'publish-id-1');

    await publishOnce({ path, what: day, publish });
    const outcome = await publishOnce({ path, what: day, publish });

    expect(outcome).toEqual({ state: 'already-out', reference: 'publish-id-1' });
    expect(publish).toHaveBeenCalledTimes(1);
  });

  it('leaves the day open when publishing failed, so a later run still carries it', async () => {
    const publish = vi.fn(async () => {
      throw new Error('the upload broke');
    });

    await expect(publishOnce({ path, what: day, publish })).rejects.toThrow('the upload broke');

    const second = vi.fn(async () => 'publish-id-2');
    const outcome = await publishOnce({ path, what: day, publish: second });

    expect(outcome).toEqual({ state: 'published', reference: 'publish-id-2' });
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('publishes again when a person asks for it by name', async () => {
    const publish = vi.fn(async () => 'publish-id-1');
    await publishOnce({ path, what: day, publish });

    const again = vi.fn(async () => 'publish-id-2');
    const outcome = await publishOnce({ path, what: day, publish: again, again: true });

    expect(outcome).toEqual({ state: 'published', reference: 'publish-id-2' });
    expect(again).toHaveBeenCalledTimes(1);
  });

  it('tells each list and channel apart', async () => {
    const publish = vi.fn(async () => 'publish-id-1');
    await publishOnce({ path, what: day, publish });

    const other = vi.fn(async () => 'publish-id-2');
    const outcome = await publishOnce({ path, what: { ...day, list: 'us' }, publish: other });

    expect(outcome.state).toBe('published');
    expect(other).toHaveBeenCalledTimes(1);
  });

  it('names the code a run returns when the day is already out', () => {
    expect(ALREADY_OUT).toBe(8);
  });
});
