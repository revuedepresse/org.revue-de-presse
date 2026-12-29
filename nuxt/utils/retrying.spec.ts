import { describe, expect, it, vi } from 'vitest';
import { ATTEMPTS, pauseBefore, withRetries } from './retrying';

describe('asking again when the answer never came', () => {
  it('gives back the answer when it arrives first time', async () => {
    const asked = vi.fn().mockResolvedValue('an answer');

    await expect(withRetries(asked, { pause: 0 })).resolves.toBe('an answer');
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it('asks again after a failure and keeps the answer that follows', async () => {
    const asked = vi
      .fn()
      .mockRejectedValueOnce(new Error('GOAWAY'))
      .mockRejectedValueOnce(new Error('GOAWAY'))
      .mockResolvedValue('an answer');

    await expect(withRetries(asked, { pause: 0 })).resolves.toBe('an answer');
    expect(asked).toHaveBeenCalledTimes(3);
  });

  it('gives up rather than asking for ever, and says what went wrong', async () => {
    const asked = vi.fn().mockRejectedValue(new Error('still GOAWAY'));

    await expect(withRetries(asked, { pause: 0 })).rejects.toThrow('still GOAWAY');
    expect(asked).toHaveBeenCalledTimes(ATTEMPTS);
  });

  // A run of several hours meets a recycled connection sooner or later, and
  // asking again straight away meets whatever closed it. The wait grows.
  it('waits longer before each further attempt', () => {
    expect(pauseBefore(2)).toBeGreaterThan(pauseBefore(1));
    expect(pauseBefore(3)).toBeGreaterThan(pauseBefore(2));
    expect(pauseBefore(1)).toBeGreaterThan(0);
  });
});
