import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

// Criterion 8.2 asks the source to be valid, and several ARIA mistakes are
// invalidity rather than style: an attribute on a role that does not take it,
// a name on an element that cannot carry one, a landmark or dialog with no
// name at all. These are what an HTML validator found on the rendered pages,
// pinned here at the component that emits them.

const __dirname = dirname(fileURLToPath(import.meta.url));
const componentsDir = join(__dirname, '../../src/components');
const read = (c: string) => readFileSync(join(componentsDir, `${c}.vue`), 'utf8');

describe('ARIA that the markup can actually carry (criterion 8.2)', () => {
  it('the calendar does not put aria-disabled on a plain table cell', () => {
    // Dropping role="gridcell" left the <td> an implicit role="cell", which
    // does not take aria-disabled. An unavailable day renders no link at all,
    // so there is nothing to mark disabled in the first place.
    expect(read('DateGrid')).not.toMatch(/aria-disabled=/);
  });

  it('the metrics give their counts a role that can carry a name', () => {
    // aria-label on a bare <span> is ignored: a generic element takes no
    // accessible name. Every labelled element here must declare a role first,
    // so the assertion walks each opening tag that carries a label.
    const source = read('MetricsBar');
    const unroled = [...source.matchAll(/<(\w+)((?:[^<>]|\n)*?)aria-label=/g)]
      // A capture group is typed as possibly absent. An opening tag with no
    // attributes at all carries no role either, so it belongs in the list.
    .filter(([, tag, attrs]) => tag === 'span' && !/role="/.test(attrs ?? ''))
      .map(([match]) => match.replace(/\s+/g, ' ').slice(0, 60));
    expect(unroled, 'aria-label on a span with no role is dropped').toEqual([]);
  });
});

describe('landmarks and dialogs are named (criteria 9.2, 12.6)', () => {
  it('the sidebar landmark is named', () => {
    expect(read('Sidebar')).toMatch(/<aside[^>]*aria-label/);
  });

  it('the calendar dialog is named', () => {
    expect(read('Calendar')).toMatch(/aria-label(?:ledby)?=/);
  });

  it('the filters dialog is named', () => {
    const source = read('FiltersSheet');
    const dialog = source.match(/<div(?:[^<>]|\n)*?role="dialog"(?:[^<>]|\n)*?>/);
    expect(dialog, 'no dialog found').not.toBeNull();
    expect(dialog![0]).toMatch(/aria-label/);
  });
});

describe('no role that only repeats the element', () => {
  it('the sources list does not restate role="list" on a <ul>', () => {
    expect(read('SourcesPage')).not.toMatch(/<ul[^>]*role="list"/);
  });
});

describe('one complementary region, not two nested ones', () => {
  // `rdp-app__column` is a grid column that happens to hold the sidebar. As an
  // <aside> it declared a second, unnamed complementary landmark wrapping the
  // real one, which a validator reports and a screen-reader's landmark list
  // shows twice. The column is a <div>; Sidebar remains the landmark.
  it('the layout column is not itself a landmark', () => {
    expect(read('App')).not.toMatch(/<aside[^>]*class="rdp-app__column"/);
    expect(read('App')).toMatch(/<div[^>]*class="rdp-app__column"/);
  });

  it('the sidebar is still the one that is', () => {
    expect(read('Sidebar')).toMatch(/<aside[^>]*aria-label/);
  });
});
