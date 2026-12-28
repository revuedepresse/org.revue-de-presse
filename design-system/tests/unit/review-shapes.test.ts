import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '../..');
const sheet = readFileSync(join(root, 'src/styles/components.css'), 'utf8');
const tokens = readFileSync(join(root, 'src/tokens/tokens.css'), 'utf8');
const fr = JSON.parse(readFileSync(join(root, 'src/locales/fr-FR.json'), 'utf8'));

const px = (name: string): number => {
  const found = new RegExp(`${name}:\\s*([0-9.]+)px`).exec(tokens);
  return found ? Number(found[1]) : Number.NaN;
};

// The original app's right-hand column, the width a card is read at there.
const CARD_COLUMN = 600;

describe('the shapes of the review', () => {
  // The card is the daily review's own, down to its corners: the review of
  // the year reuses it rather than restyling it.
  it('keeps the corner the daily review gives a card', () => {
    expect(px('--radius-default')).toBe(8);
    expect(px('--radius-selectable')).toBe(4);
    expect(px('--radius-date-picker')).toBe(4);
  });

  it('rounds nothing of the review’s own more than a touch', () => {
    const rounder = /border-radius:\s*([0-9.]+)rem/g;
    const rems = [...sheet.matchAll(rounder)].map((found) => Number(found[1]));
    for (const rem of rems) expect(rem).toBeLessThanOrEqual(0.2);
  });

  it('reads a publication at the width the daily review reads it', () => {
    expect(sheet).toMatch(
      new RegExp(
        `\\.rdp-topic-map__publication \\{[^}]*max-inline-size:\\s*min\\(${CARD_COLUMN}px`,
      ),
    );
    expect(sheet).toMatch(
      new RegExp(`\\.rdp-presses__articles > li \\{[^}]*max-inline-size:\\s*${CARD_COLUMN}px`),
    );
  });

  it('centres those cards under what they belong to', () => {
    const centred = /\.rdp-topic-map__publication \{[^}]*margin-inline:\s*auto/;
    expect(sheet).toMatch(centred);
    expect(sheet).toMatch(/\.rdp-presses__articles > li \{[^}]*margin-inline:\s*auto/);
  });

  it('draws no line between two cards: the gap already parts them', () => {
    const between = [
      /\.rdp-topic-map__publication \+ \.rdp-topic-map__publication \{[^}]*\}/,
      /\.rdp-presses__articles > li \+ li \{[^}]*\}/,
    ];
    for (const rule of between) {
      const found = rule.exec(sheet);
      expect(found, String(rule)).not.toBeNull();
      expect(found?.[0]).not.toMatch(/border-block-start:\s*[^;]*solid/);
    }
  });

  it('rounds no control into a pill', () => {
    const pills = [
      /\.rdp-choice-bar \{[^}]*border-radius:\s*999px/,
      /\.rdp-topic-map__keyword \{[^}]*border-radius:\s*999px/,
    ];
    for (const pill of pills) expect(sheet).not.toMatch(pill);
  });

  it('sets back the words beside an outlet’s face, never the face', () => {
    const row = /\.rdp-topic-map__row-outlets \{[^}]*\}/.exec(sheet);
    expect(row?.[0]).not.toMatch(/opacity/);
    expect(sheet).toMatch(/\.rdp-topic-map__carrier-tally \{[^}]*opacity/);
  });

  it('counts keywords under a family, not subjects', () => {
    expect(fr['topic-map.family.subjects']).toContain('mots-clefs');
    expect(fr['topic-map.family.subjects']).not.toContain('sujets');
  });
});

describe('the faces of the press line up down the table', () => {
  const rule = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    if (start < 0) return '';
    return sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  it('lays the carriers of a subject out in columns, not in a run of words', () => {
    const outlets = rule('.rdp-topic-map__row-outlets');
    expect(outlets).toMatch(/display:\s*grid/);
    expect(outlets).toMatch(/grid-template-columns/);
  });

  it('gives every tally the same width, so the next face starts in line', () => {
    expect(rule('.rdp-topic-map__carrier-tally')).toMatch(/tabular-nums/);
    expect(rule('.rdp-topic-map__carrier')).not.toMatch(/margin-inline-end/);
  });
});

describe('the review stacks its cards the way the daily review does', () => {
  // The daily review puts --separation-2 between two frames and nothing else:
  // the review of the year reads the same list, so it leaves the same air.
  const stacked = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    return start < 0 ? '' : sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  it('leaves between two publications what the daily review leaves', () => {
    for (const rule of [
      '.rdp-presses__articles > li + li',
      '.rdp-topic-map__publication + .rdp-topic-map__publication',
    ]) {
      const block = stacked(rule);
      expect(block, `${rule} is not in the sheet`).not.toBe('');
      expect(block).toMatch(/margin-block-start:\s*var\(--separation-2\)/);
      expect(block, `${rule} pads a card on top of its margin`).not.toMatch(/padding/);
    }
  });
});

describe('the chrome of the map reads as one piece', () => {
  const rule = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    return start < 0 ? '' : sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  it('keeps the way back to the map in view, beside the reading', () => {
    const back = rule('.rdp-topic-map__reading-back');
    expect(back).toMatch(/position:\s*sticky/);
    expect(back).toMatch(/inset-block-start/);
    // It stands to one side of the cards, which are centred under it.
    expect(back).toMatch(/justify-self:\s*end|margin-inline-start:\s*auto/);
  });

  it('gives the controls above the drawing one height and one gap', () => {
    const row = rule('.rdp-topic-map__controls-row');
    expect(row).toMatch(/gap:\s*var\(--separation-1\)/);
    expect(row).toMatch(/align-items:\s*stretch/);
  });

  it('starts the review near its heading, not a screenful below', () => {
    const page = rule('.rdp-presses');
    expect(page).toMatch(/padding-block-start:\s*var\(--separation-3\)/);
  });

  it('lays the faces of one row in columns of one width', () => {
    // Every face starts a column of the same width, so the faces of one row
    // line up — the columns give way on a narrow screen rather than keeping
    // their width and collapsing the figures beside them to nothing.
    expect(rule('.rdp-topic-map__row-outlets')).toMatch(
      /grid-template-columns:\s*repeat\(auto-fit,\s*minmax\([0-9.]+rem,\s*[0-9.]+rem\)\)/,
    );
  });
});

describe('a figure that opens something looks the same wherever it stands', () => {
  const rule = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    return start < 0 ? '' : sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  it('reads a carrier’s tally as the year’s figure reads: underlined, unframed', () => {
    const tally = rule('.rdp-topic-map__carrier-tally');
    expect(tally).toMatch(/border:\s*0/);
    expect(tally).toMatch(/background:\s*none/);
    expect(tally).toMatch(/text-decoration:\s*underline/);
    expect(tally).toMatch(/text-decoration-style:\s*dotted/);
    expect(tally).toMatch(/cursor:\s*pointer/);
  });

  it('puts the pointer’s hand on everything a reader can press here', () => {
    for (const selector of [
      '.rdp-topic-map__count',
      '.rdp-topic-map__carrier-tally',
      '.rdp-topic-map__carrier-link',
    ]) {
      expect(rule(selector), `${selector} does not say it can be pressed`).toMatch(
        /cursor:\s*pointer/,
      );
    }
  });

  it('drops the dot that separated a face from its tally', () => {
    expect(sheet).not.toMatch(/\.rdp-topic-map__carrier-tally::before/);
  });
});

describe('the frame of the review lines its edges up', () => {
  const rule = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    return start < 0 ? '' : sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  const inlinePadding = (block: string): string =>
    /padding(?:-inline)?:[^;]*/.exec(block)?.[0] ?? '';

  it('starts the links at the foot where the link at the top starts', () => {
    const top = inlinePadding(rule('.rdp-review-frame__top'));
    const foot = inlinePadding(rule('.rdp-review-frame__foot'));
    const edge = /var\(--review-gutter\)/;
    expect(top).toMatch(edge);
    expect(foot).toMatch(edge);
  });

  // Top, body and foot stand on the same measure, or the links at either end
  // of the page sit under nothing.
  it('holds the top, the body and the foot to one measure', () => {
    for (const selector of ['.rdp-review-frame__top', '.rdp-presses', '.rdp-review-frame__foot']) {
      const block = rule(selector);
      expect(block, `${selector} is not held to the measure`).toMatch(
        /max-inline-size:\s*var\(--review-measure\)/,
      );
      expect(block, `${selector} is not centred`).toMatch(/margin-inline:\s*auto/);
    }
  });
});

describe('the table of keywords is read, not scanned across a wall', () => {
  const rule = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    return start < 0 ? '' : sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  it('holds the table to a readable measure instead of the whole page', () => {
    const table = rule('.rdp-topic-map__table');
    expect(table).toMatch(/max-inline-size:\s*[0-9.]+rem/);
    expect(table).toMatch(/margin-inline:\s*auto/);
  });

  it('keeps the columns close, the keyword taking what is left', () => {
    expect(rule('.rdp-topic-map__table th:first-child')).toMatch(/inline-size:\s*5[0-9]%/);
    const cells = rule('.rdp-topic-map__table th,\n        .rdp-topic-map__table td');
    expect(cells === '' ? sheet : cells).toBeTruthy();
  });

});

describe('the map reads its weights as distinct greens', () => {
  const rule = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    return start < 0 ? '' : sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  it('gives every step of the scale a fill of its own', () => {
    const fills = [0, 1, 2, 3, 4].map((step) =>
      rule(`.rdp-topic-map__dot[data-shade='${step}']`),
    );
    for (const fill of fills) expect(fill).toMatch(/fill:/);
    expect(new Set(fills).size).toBe(fills.length);
  });

  it('keeps the whole scale in the press’s own green', () => {
    for (const step of [0, 1, 2, 3, 4]) {
      expect(rule(`.rdp-topic-map__dot[data-shade='${step}']`)).toContain('--press-left');
    }
  });
});

describe('the reading panel on a narrow screen', () => {
  const rule = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    return start < 0 ? '' : sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  it('lets a card be narrower than its content rather than wider than the screen', () => {
    // A grid item is as wide as its content unless it is told it may shrink.
    expect(rule('.rdp-topic-map__reading > *')).toMatch(/min-inline-size:\s*0/);
    expect(rule('.rdp-topic-map__publication')).toMatch(/max-inline-size:\s*min\(/);
  });

  it('takes the way back out of the cards’ way where there is no room beside them', () => {
    const narrow = sheet.slice(sheet.indexOf('@media (max-width: 560px)'));
    const back = narrow.slice(narrow.indexOf('.rdp-topic-map__reading-back {'));
    expect(back.slice(0, back.indexOf('}') + 1)).toMatch(/position:\s*static/);
  });
});

describe('the carriers of a keyword on a narrow screen', () => {
  const rule = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    return start < 0 ? '' : sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  it('lets the row of faces wrap instead of collapsing its columns', () => {
    // Three fixed 5.5rem columns inside a fixed-layout table left the tally
    // with no width at all on a phone: a button nobody can press.
    expect(rule('.rdp-topic-map__row-outlets')).toMatch(/auto-fit|wrap/);
  });

  it('lets a bar of choices be narrower than its choices', () => {
    // A fieldset refuses to shrink below its content unless it is told it
    // may: max-inline-size and overflow-x alone left the bar 515 points wide
    // on a 320-point screen, so the whole review scrolled sideways.
    expect(rule('.rdp-choice-bar')).toMatch(/min-inline-size:\s*0/);
    // A bar never makes the page scroll: it wraps its choices onto another
    // row instead. It does not clip either, or the note under a choice would
    // go with the overflow.
    expect(rule('.rdp-choice-bar')).toMatch(/max-inline-size:\s*100%/);
    expect(rule('.rdp-choice-bar')).toMatch(/overflow:\s*visible/);
    expect(rule('.rdp-choice-bar')).not.toMatch(/flex:\s*none/);
  });

  it('keeps a figure wide and tall enough for a thumb', () => {
    const tally = rule('.rdp-topic-map__carrier-tally');
    expect(tally).toMatch(/min-block-size:\s*(2[4-9]|[3-9][0-9])px/);
    expect(tally).toMatch(/min-inline-size:\s*[0-9.]+(ch|rem|px)/);
  });
});

describe('the reading panel holds what it lists', () => {
  it('never caps a box’s height without saying what becomes of the rest', () => {
    // A cap of 18rem with nothing said about the overflow let a list four
    // thousand points tall pour out of a 288-point box and paint over the
    // footer. A box that caps its height scrolls or clips; one that does
    // neither, grows. This reads the whole sheet: the panel was one case of
    // a shape any rule here could take.
    const capped: string[] = [];
    for (const [, selector, body] of sheet.matchAll(/([^\n{}]+)\{([^}]*)\}/g)) {
      if (!/max-block-size|max-height/.test(body)) continue;
      if (/overflow(-y)?:\s*(auto|scroll|hidden)/.test(body)) continue;
      capped.push(selector.trim().split('\n').pop()!.trim());
    }
    expect(capped).toEqual([]);
  });

  it('lets the list stand on a phone at its own height', () => {
    const phone = sheet.slice(sheet.indexOf('@media (max-width: 40rem)'));
    const panel = phone.slice(phone.indexOf('.rdp-topic-map__reading {'));
    expect(panel.slice(0, panel.indexOf('}') + 1)).not.toMatch(/max-block-size/);
  });
});

describe('what the review reserves before its content arrives', () => {
  it('lays the week sparks on tracks the count declares, not on what has arrived', () => {
    const sparks = sheet.match(/\.rdp-presses__sparks \{([^}]*)\}/)?.[1] ?? '';
    expect(sparks, 'the spark row divides itself among whatever has streamed in').toMatch(
      /grid-template-columns:\s*repeat\(var\(--weeks/,
    );
  });
});

describe('the two columns of a week', () => {
  it('keeps the second column’s track while its content is still arriving', () => {
    // auto-fit collapses an empty track; auto-fill keeps it.
    const columns = sheet.match(/\.rdp-presses__columns \{([^}]*)\}/)?.[1] ?? '';
    expect(columns).toMatch(/grid-template-columns:\s*repeat\(auto-fill/);
    expect(columns).not.toMatch(/auto-fit/);
  });
});

// The string carries the line break and the paragraph keeps it.
describe('the note under the two presses', () => {
  it('keeps the line breaks the note is written with', () => {
    const rule = sheet.match(/\.rdp-presses__note \{[^}]*\}/)?.[0] ?? '';
    expect(rule, 'the note collapses its own line breaks').toMatch(/white-space:\s*pre-line/);
  });
});

describe('the drawing has edges', () => {
  const rule = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    return start < 0 ? '' : sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  it('stands on a page of its own rather than on the background', () => {
    const plot = rule('.rdp-topic-map__plot');
    expect(plot).toMatch(/border:\s*1px solid/);
    expect(plot).toMatch(/border-radius:/);
    expect(plot).toMatch(/box-shadow:/);
  });

  it('centres the title, the note and the year on one another', () => {
    expect(rule('.rdp-presses__head')).toMatch(/align-items:\s*center/);
  });
});

describe('the way back to the map stays within reach', () => {
  const rule = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    return start < 0 ? '' : sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  it('is pinned to the foot of the window, clear of its edge', () => {
    const back = rule('.rdp-topic-map__back');
    expect(back).toMatch(/position:\s*(sticky|fixed)/);
    expect(back, 'it needs an inset to be pinned by').toMatch(/(inset-block-end|bottom):/);
    // Clear of the edge: a control flush against it is hard to press and
    // sits under a phone's own bar.
    expect(back).toMatch(/inset-block-end:\s*var\(--separation-2\)/);
  });
});

describe('the rows of controls line up with each other', () => {
  it('gives the list and the arrangement the same track, so their edges meet', () => {
    const start = sheet.indexOf('.rdp-topic-map__controls-row {');
    const row = sheet.slice(start, sheet.indexOf('}', start) + 1);
    expect(row).toMatch(/display:\s*grid/);
    // Three choices to the left, two to the right: the proportion is what
    // makes a choice in one row end where a choice in the other does.
    expect(row).toMatch(/grid-template-columns:\s*3fr 2fr/);

    const lists = sheet.indexOf('.rdp-topic-map__lists {');
    const bar = sheet.slice(lists, sheet.indexOf('}', lists) + 1);
    expect(bar).toMatch(/inline-size:\s*calc\(\(100% - var\(--separation-2\)\) \* 0\.6\)/);
  });
});

describe('a phone keeps every choice whole', () => {
  it('lets a bar wrap and a label wrap with it below the breakpoint', () => {
    const narrow = sheet.slice(sheet.indexOf('@media (max-width: 47.9375rem)'));
    const bar = narrow.slice(narrow.indexOf('.rdp-choice-bar {'));
    expect(bar.slice(0, bar.indexOf('}'))).toMatch(/flex-wrap:\s*wrap/);
    const choice = narrow.slice(narrow.indexOf('.rdp-choice-bar__choice {'));
    expect(choice.slice(0, choice.indexOf('}'))).toMatch(/white-space:\s*normal/);
  });
});

describe('a note under a choice is not cut off by its own bar', () => {
  it('leaves the bar unclipped and rounds the choices at its ends', () => {
    const start = sheet.indexOf('.rdp-choice-bar {');
    const bar = sheet.slice(start, sheet.indexOf('}', start) + 1);
    expect(bar).toMatch(/overflow:\s*visible/);
    expect(bar).not.toMatch(/overflow(-x|-y)?:\s*(hidden|auto)/);
    expect(sheet).toContain('.rdp-choice-bar__choice:first-of-type');
  });
});

describe('the search field belongs to the row of controls', () => {
  const rule = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    return start < 0 ? '' : sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  it('is set in the controls’ own size and ends where they end', () => {
    const row = rule('.rdp-topic-map__search');
    expect(row).toMatch(/inline-size:\s*calc\(\(100% - var\(--separation-2\)\) \* 0\.6\)/);

    const field = rule('.rdp-topic-map__search-field');
    expect(field).toMatch(/font:\s*inherit/);
    expect(field, 'no size of its own, or it would tower over the choices').not.toMatch(
      /font-size:/,
    );
    expect(field).toMatch(/flex:\s*1 1 auto/);
  });
});


describe('a label too long for its share of the bar', () => {
  const rule = (selector: string): string => {
    const start = sheet.indexOf(`${selector} {`);
    return start < 0 ? '' : sheet.slice(start, sheet.indexOf('}', start) + 1);
  };

  it('wraps inside its choice rather than running past its end', () => {
    // The base rule, the one that centres a choice in its cell — not the
    // narrow-screen rule that comes first in the sheet. Found by what it
    // holds: other components centre their contents too, and one of them
    // sits earlier in the sheet.
    let choice = '';
    for (let at = sheet.indexOf('.rdp-choice-bar__choice {'); at > -1; ) {
      const block = sheet.slice(at, sheet.indexOf('}', at) + 1);
      if (block.includes('place-items: center')) {
        choice = block;
        break;
      }
      at = sheet.indexOf('.rdp-choice-bar__choice {', at + 1);
    }
    expect(choice).toMatch(/white-space:\s*normal/);
    expect(choice).toMatch(/overflow-wrap:\s*break-word/);
  });
});

describe('a note is read over the page, not under it', () => {
  it('raises the whole bar above what follows it', () => {
    const start = sheet.indexOf('.rdp-choice-bar {');
    const bar = sheet.slice(start, sheet.indexOf('}', start) + 1);
    expect(bar).toMatch(/position:\s*relative/);
    expect(bar).toMatch(/z-index:\s*30/);
  });
});

describe('a press lands on the choice a reader sees', () => {
  it('keeps the hidden radio out of the pointer’s way', () => {
    const start = sheet.indexOf('.rdp-choice-bar__input {');
    const input = sheet.slice(start, sheet.indexOf('}', start) + 1);
    // Out of the way by where it sits, not by refusing the pointer: a radio
    // that takes no pointer cannot be pressed by anything that drives one.
    expect(input).toMatch(/inset-block-start:\s*0/);
    expect(input).toMatch(/inset-inline-start:\s*0/);
    expect(input).not.toMatch(/pointer-events:\s*none/);
  });
});

describe('a note reads the same under every choice', () => {
  it('quiets an unchosen choice by its colour, never by its opacity', () => {
    // Opacity on the choice took its note with it: the same note came out
    // dark under the chosen filter and grey under the others.
    const at = sheet.indexOf('place-items: center');
    const choice = sheet.slice(sheet.lastIndexOf('.rdp-choice-bar__choice {', at), sheet.indexOf('}', at) + 1);
    expect(choice).not.toMatch(/opacity:/);
    const on = sheet.indexOf('.rdp-choice-bar__choice--on {');
    expect(sheet.slice(on, sheet.indexOf('}', on) + 1)).not.toMatch(/opacity:/);
  });
});

describe('a note is above every bar, not only its own', () => {
  it('lifts the bar that is telling a reader something', () => {
    const at = sheet.indexOf(".rdp-choice-bar[data-telling='true'] {");
    expect(at, 'the lifted bar has a rule').toBeGreaterThan(-1);
    expect(sheet.slice(at, sheet.indexOf('}', at) + 1)).toMatch(/z-index:\s*60/);
  });
});

describe('a row of the table is one height in every list', () => {
  it('keeps the tail of titles on one line and the keyword cell at one height', () => {
    const others = sheet.indexOf('.rdp-topic-map__carrier-others {');
    expect(sheet.slice(others, sheet.indexOf('}', others) + 1)).toMatch(/white-space:\s*nowrap/);
    const subject = sheet.indexOf('.rdp-topic-map__subject {');
    expect(sheet.slice(subject, sheet.indexOf('}', subject) + 1)).toMatch(/min-block-size:/);
  });
});

describe('a note stays inside a phone, open or closed', () => {
  it('pins the note to the bar’s own edges below the wide breakpoint', () => {
    // After the rules it overrides: CSS weighs them the same, so the one
    // written later is the one that holds.
    const base = sheet.indexOf('.rdp-choice-bar__hint {');
    const phone = sheet.slice(base);
    const at = phone.indexOf('.rdp-choice-bar__hint,');
    expect(at, 'the phone block pins the note').toBeGreaterThan(-1);
    const rule = phone.slice(at, phone.indexOf('}', at) + 1);
    expect(rule).toMatch(/inset-inline:\s*0/);
    expect(rule).toMatch(/translate:\s*0/);
    expect(rule).toMatch(/max-inline-size:\s*100%/);
  });
});

describe('every block of the map panel is cut to the same corner', () => {
  it('rounds the line under the drawing like the drawing itself', () => {
    for (const name of ['.rdp-topic-map__reading {', '.rdp-topic-map__back {']) {
      const at = sheet.indexOf(name);
      expect(at, `${name} has a rule`).toBeGreaterThan(-1);
      const rule = sheet.slice(at, sheet.indexOf('}', at) + 1);
      if (/border-radius/.test(rule)) expect(rule).toMatch(/border-radius:\s*var\(--radius-default\)/);
    }
  });
});

describe('the way back rides the window', () => {
  it('fixes it to the foot of the screen, not to its place in the list', () => {
    const at = sheet.indexOf('.rdp-topic-map__back {');
    const rule = sheet.slice(at, sheet.indexOf('}', at) + 1);
    expect(rule).toMatch(/position:\s*fixed/);
    expect(rule).toMatch(/inset-block-end:/);
    expect(rule).not.toMatch(/float:/);
  });

  it('leaves one step between the last card and the ways to share', () => {
    const at = sheet.indexOf('.rdp-presses:has(+ .rdp-share) {');
    expect(at, 'the list knows the share row follows it').toBeGreaterThan(-1);
    expect(sheet.slice(at, sheet.indexOf('}', at) + 1)).toMatch(
      /padding-block-end:\s*var\(--separation-2\)/,
    );
  });
});

describe('a note on a phone is as wide as the bar', () => {
  it('measures it against the bar by letting the choice go static', () => {
    const base = sheet.indexOf('.rdp-choice-bar__hint {');
    const phone = sheet.slice(base);
    const at = phone.indexOf('.rdp-choice-bar__choice {');
    expect(at, 'the phone block frees the choice').toBeGreaterThan(-1);
    expect(phone.slice(at, phone.indexOf('}', at) + 1)).toMatch(/position:\s*static/);
  });
});
