import { describe, expect, it } from 'vitest';
import { latestAsked } from './latest-answer';

describe('only the answer a reader last asked for counts', () => {
  it('knows the last request from the ones before it', () => {
    const asking = latestAsked();
    const first = asking.ask();
    const second = asking.ask();
    expect(asking.isLatest(second)).toBe(true);
    expect(asking.isLatest(first)).toBe(false);
  });

  it('holds while nothing else is asked for', () => {
    const asking = latestAsked();
    const only = asking.ask();
    expect(asking.isLatest(only)).toBe(true);
    expect(asking.isLatest(only)).toBe(true);
  });

  it('counts each request once, however fast they follow', () => {
    const asking = latestAsked();
    const asked = [asking.ask(), asking.ask(), asking.ask()];
    expect(new Set(asked).size).toBe(3);
    expect(asking.isLatest(asked[2]!)).toBe(true);
    expect(asked.slice(0, 2).some((one) => asking.isLatest(one))).toBe(false);
  });
});
