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

// The counts sit at the card's trailing edge, so their width decides where
// the marks beside them land. Cut every count to one slot and the marks
// stand in a column down the page, whatever the figures say.
describe('the counts are set on one width each', () => {
  const sheet = styleSheet();
  const blockFor = (selector: string): string => {
    const at = sheet.indexOf(`${selector} {`);
    expect(at).toBeGreaterThan(-1);
    let depth = 0;
    for (let i = sheet.indexOf('{', at); i < sheet.length; i += 1) {
      if (sheet[i] === '{') depth += 1;
      if (sheet[i] === '}') {
        depth -= 1;
        if (depth === 0) return sheet.slice(at, i + 1);
      }
    }
    return '';
  };

  it('gives the figures one width apiece', () => {
    expect(blockFor('.rdp-metrics-bar')).toMatch(/font-variant-numeric:\s*tabular-nums/);
  });

  it('holds a slot wide enough for the longest count the review writes', () => {
    const rule = blockFor('.rdp-metrics-bar__count');
    // The compact form writes at most seven glyphs — « 123,5 k », and
    // « 123,5 M » is no wider — which is what this slot takes.
    expect(rule).toMatch(/min-inline-size:\s*6\.5ch/);
    // Set from the left, so a count stands beside the mark it counts; the
    // slack falls after it, where it moves nothing.
    expect(rule).toMatch(/text-align:\s*start/);
  });
});
