import { describe, expect, it } from 'vitest';
import { styleSheet, stylesFor } from './_styles';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

// Structure and state, the half of RGAA 5 that markup decides rather than
// the palette:
//
//  - 12.7 wants a way past the navigation to the main content on every page.
//    The sidebar carries a calendar, two snapshot lists and a footer's worth
//    of links ahead of the day's publications, so reaching the posts by
//    keyboard without one means a long walk.
//  - 9.2 and 12.x want the regions named: the footer's site links are
//    navigation and should say so.
//  - 11.10 wants an error tied to the field it describes, not merely placed
//    near it, and the field marked invalid.
//  - 7.1 and 7.3 want an ARIA widget role to come with the keyboard contract
//    that role implies. The calendar declares `grid` and `gridcell` but
//    implements neither roving focus nor arrow keys; its days are real links
//    in a real table, which is already operable, so the roles only mislead.

const __dirname = dirname(fileURLToPath(import.meta.url));
const componentsDir = join(__dirname, '../../src/components');
const localesDir = join(__dirname, '../../src/locales');

const read = (component: string) =>
  readFileSync(join(componentsDir, `${component}.vue`), 'utf8');

const dictionary = (locale: string): Record<string, string> =>
  JSON.parse(readFileSync(join(localesDir, `${locale}.json`), 'utf8'));

describe('skip link (RGAA 5 criterion 12.7)', () => {
  it('App offers a link to the main content', () => {
    expect(read('App')).toMatch(/class="rdp-app__skip-link"/);
  });

  it('the skip link points at the id the main region carries', () => {
    const source = read('App');
    const target = source.match(/class="rdp-app__skip-link"[\s\S]*?href="#([\w-]+)"/);
    expect(target, 'skip link has no href').not.toBeNull();
    expect(source).toMatch(new RegExp(`<main[^>]*id="${target![1]}"`));
  });

  it('the skip link is reachable rather than hidden from assistive tech', () => {
    const source = read('App');
    expect(source).not.toMatch(/class="rdp-app__skip-link"[^>]*aria-hidden/);
    expect(styleSheet()).toMatch(/^\.rdp-app__skip-link:focus/m);
  });

  it('the year review carries the same link, under the same rules', () => {
    const source = read('ReviewFrame');
    expect(source).toMatch(/class="rdp-app__skip-link"/);
    expect(source).not.toMatch(/class="rdp-app__skip-link"[^>]*aria-hidden/);
    const target = source.match(/class="rdp-app__skip-link"[\s\S]*?href="#([\w-]+)"/);
    expect(target, 'skip link has no href').not.toBeNull();
    expect(styleSheet()).toMatch(/^\.rdp-app__skip-link \{/m);
  });

  it('the skip link is translated in both dictionaries', () => {
    for (const locale of ['fr-FR', 'en-GB']) {
      expect(dictionary(locale)['app.skip-to-content']).toBeTruthy();
    }
  });
});

describe('named regions (RGAA 5 criteria 9.2 and 12.6)', () => {
  it('the footer site links sit in a navigation region', () => {
    expect(read('BannerAbout')).toMatch(/<nav[^>]*class="rdp-banner-about__nav"/);
  });

  it('that navigation region is named', () => {
    const source = read('BannerAbout');
    expect(source).toMatch(/<nav[^>]*aria-label=/);
    for (const locale of ['fr-FR', 'en-GB']) {
      expect(dictionary(locale)['footer.about.nav-label']).toBeTruthy();
    }
  });
});

describe('current state (RGAA 5 criterion 9.2)', () => {
  // SnapshotsList marks its chosen entry with `aria-selected`, which is what
  // `role="option"` expects; `aria-current` on top of it would say the same
  // thing twice. The calendar is the one that needs changing: with the grid
  // roles gone, `aria-selected` has no role to belong to, and the chosen day
  // is a link — `aria-current="date"` is what carries it.
  it('the chosen snapshot list entry is conveyed, not only coloured', () => {
    expect(read('SnapshotsList')).toMatch(/aria-(selected|current)=/);
  });

  it('the chosen calendar day is marked current', () => {
    expect(read('DateGrid')).toMatch(/aria-current=/);
  });

  it('the calendar does not keep aria-selected once the grid roles are gone', () => {
    expect(read('DateGrid')).not.toMatch(/aria-selected=/);
  });
});

describe('error reporting (RGAA 5 criterion 11.10)', () => {
  for (const field of ['TextField', 'EmailField', 'PasswordField']) {
    it(`${field} marks the input invalid when it is in error`, () => {
      expect(read(field)).toMatch(/aria-invalid=/);
    });

    it(`${field} points the input at its message`, () => {
      expect(read(field)).toMatch(/aria-describedby=/);
    });
  }
});

describe('the calendar claims only the semantics it implements', () => {
  it('does not declare a grid widget it has no keyboard contract for', () => {
    const source = read('DateGrid');
    expect(source).not.toMatch(/role="grid"/);
    expect(source).not.toMatch(/role="gridcell"/);
  });

  it('keeps the table markup that makes its days readable', () => {
    const source = read('DateGrid');
    expect(source).toMatch(/<th scope="col"/);
    expect(source).toMatch(/<caption/);
  });
});

describe('the snapshot lists claim only the semantics they implement', () => {
  // `role="listbox"` with `role="option"` promises arrow keys, Home/End and a
  // single tab stop. What was implemented was a tab stop per item with
  // Enter/Space handlers — operable, so never blocking, but not the contract
  // the role announces (criteria 7.1 and 7.3). Each entry is a real button
  // now: keyboard-correct without a roving-focus implementation to maintain,
  // and the chosen one says so with aria-current.
  it('declares no listbox it has no keyboard contract for', () => {
    const source = read('SnapshotsList');
    expect(source).not.toMatch(/role="listbox"/);
    expect(source).not.toMatch(/role="option"/);
  });

  it('makes each entry a control of its own rather than a focusable list item', () => {
    const source = read('SnapshotsList');
    // An anchor, so the address works without script; see snapshots-list-links.
    expect(source).toMatch(/<a\b[\s\S]*?rdp-snapshots-list__item/);
    expect(source).not.toMatch(/tabindex="0"/);
  });

  it('marks the chosen entry with aria-current', () => {
    expect(read('SnapshotsList')).toMatch(/aria-current=/);
  });

  it('mutes the chosen entry too, so a list that does not apply never reads as live', () => {
    const sheet = styleSheet();
    const backgroundOf = (selector: string) =>
      new RegExp(`\\.rdp-snapshots-list--disabled \\.${selector}\\s*\\{([^}]*)\\}`)
        .exec(sheet)?.[1]
        ?.match(/background:\s*([^;]+);/)?.[1]
        ?.trim();

    const chosen = backgroundOf('rdp-snapshots-list__item--selected');

    expect(chosen).toBeDefined();
    expect(chosen).not.toMatch(/--color-brand/);
    expect(chosen).toMatch(/^var\(--color-[\w-]+\)$/);
    expect(chosen).toBe(backgroundOf('rdp-snapshots-list__header'));
  });

  it('mutes the entries that are not chosen, and spares the one that is', () => {
    const rule =
      /\.rdp-snapshots-list--disabled\s+\.rdp-snapshots-list__item:not\(\.rdp-snapshots-list__item--selected\)\s*\{([^}]*)\}/.exec(
        styleSheet(),
      );

    expect(rule).not.toBeNull();
    expect(rule?.[1]).toMatch(/color:\s*var\(--color-light-grey\)/);
  });

  it('dresses a disabled list from the palette rather than in a colour of its own', () => {
    const sheet = styleSheet();
    const block = sheet.slice(
      sheet.indexOf('.rdp-snapshots-list--disabled'),
      sheet.indexOf('.rdp-date-grid__link--unavailable'),
    );

    expect(block).not.toBe('');
    expect(block.match(/#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([]);
  });

  it('still names the group the entries belong to', () => {
    expect(read('SnapshotsList')).toMatch(/aria-labelledby=|aria-label=/);
  });
});
