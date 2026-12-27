import { describe, expect, it } from 'vitest';
import { styleSheet } from './_styles';

// A day cell is a table cell, where a declared height is a floor the row may
// exceed rather than a size it keeps. A cell holding a day number makes a
// line box and reaches 36px; a cell for a day the list does not cover holds
// nothing, makes no line box, and stops at the declared floor. The French
// edition fills almost every cell and the US edition, six days old, fills
// six — so switching between them resized every row and moved everything
// below the calendar. Stating the floor the filled cells already reach makes
// the two cases the same size.
describe('a day cell keeps its size whether or not a day falls in it', () => {
  const sheet = styleSheet();
  const cellRule = (): string => {
    const start = sheet.indexOf('.rdp-date-grid__cell {');
    expect(start).toBeGreaterThan(-1);
    return sheet.slice(start, sheet.indexOf('}', start));
  };

  it('declares the height a cell with a day number reaches', () => {
    expect(cellRule()).toMatch(/height:\s*36px/);
  });

  it('still counts the border inside that height', () => {
    expect(cellRule()).toMatch(/box-sizing:\s*border-box/);
  });

  it('keeps the padding that centres the number', () => {
    expect(cellRule()).toMatch(/padding:\s*6px 0/);
  });
});
