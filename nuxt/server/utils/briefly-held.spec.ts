import { describe, expect, it, vi } from 'vitest';
import { brieflyHeld } from './briefly-held';

describe('an answer held briefly', () => {
  it('is asked for once by everyone who asks meanwhile, and after', async () => {
    const read = vi.fn(async () => 'read');
    const held = brieflyHeld<string>({ forMs: 1000, most: 10, now: () => 0 });
    expect(await Promise.all([held('a', read), held('a', read)])).toEqual(['read', 'read']);
    expect(await held('a', read)).toBe('read');
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('is asked for again once its time is up', async () => {
    let now = 0;
    const read = vi.fn(async () => 'read');
    const held = brieflyHeld<string>({ forMs: 1000, most: 10, now: () => now });
    await held('a', read);
    now = 1001;
    await held('a', read);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('is not held when there was none', async () => {
    const held = brieflyHeld<string>({ forMs: 1000, most: 10, now: () => 0 });
    const read = vi.fn(async (): Promise<string | undefined> => undefined);
    await held('a', read);
    await held('a', read);
    expect(read).toHaveBeenCalledTimes(2);
    const failing = vi.fn(async (): Promise<string> => {
      throw new Error('down');
    });
    await expect(held('b', failing)).rejects.toThrow('down');
    await expect(held('b', failing)).rejects.toThrow('down');
    expect(failing).toHaveBeenCalledTimes(2);
  });

  it('gives way to newer ones when there are too many', async () => {
    const held = brieflyHeld<string>({ forMs: 1000, most: 2, now: () => 0 });
    const read = vi.fn(async () => 'read');
    for (const key of ['a', 'b', 'c', 'a']) await held(key, read);
    expect(read).toHaveBeenCalledTimes(4);
  });
});
