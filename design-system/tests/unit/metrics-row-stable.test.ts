import { describe, expect, it } from 'vitest';
import { styleSheet } from './_styles';

// The row above a card holds the rank pill and the metrics. The pill is only
// rendered where ranks move, so the row had two heights — one with it, one
// without — and every card below shifted by the difference. The row keeps the
// height the pill needs whether or not the pill is there.
describe('the metrics row keeps its height without a rank pill', () => {
  const sheet = styleSheet();
  const rule = (): string => {
    const start = sheet.indexOf('.rdp-bsky-post__metrics {');
    expect(start).toBeGreaterThan(-1);
    return sheet.slice(start, sheet.indexOf('}', start));
  };

  it('reserves the pill’s height', () => {
    expect(rule()).toMatch(/min-height:\s*1\.6rem/);
  });

  it('still puts the metrics at the trailing edge', () => {
    expect(rule()).toMatch(/justify-content:\s*flex-end/);
  });
});
