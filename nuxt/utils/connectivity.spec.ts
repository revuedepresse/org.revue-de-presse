import { describe, expect, it } from 'vitest';
import { applyConnectivity } from './connectivity';

const documentWhose = (offline: boolean) => {
  const marks = new Set<string>();
  if (offline) marks.add('data-offline');

  return {
    documentElement: {
      toggleAttribute: (name: string, force: boolean) => {
        if (force) marks.add(name);
        else marks.delete(name);
      },
    },
    marked: () => marks.has('data-offline'),
  };
};

describe('what the page says about its connection', () => {
  it('marks the page offline when the connection is gone', () => {
    const page = documentWhose(false);
    expect(applyConnectivity(page as never, false)).toBe(true);
    expect(page.marked()).toBe(true);
  });

  it('clears a mark left by the pre-hydration script once the connection is back', () => {
    const page = documentWhose(true);
    expect(applyConnectivity(page as never, true)).toBe(false);
    expect(page.marked()).toBe(false);
  });

  it('leaves an online page unmarked', () => {
    const page = documentWhose(false);
    expect(applyConnectivity(page as never, true)).toBe(false);
    expect(page.marked()).toBe(false);
  });
});
