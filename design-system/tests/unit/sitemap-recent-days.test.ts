import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

import enUS from '../../src/locales/en-US.json';
import frFR from '../../src/locales/fr-FR.json';

// The site map used to point at the calendar instead of listing days, which
// is right for an archive of tens of thousands of pages — but the calendar is
// in the sidebar, and the mobile layout puts the sidebar behind a sheet that
// a script opens. With JavaScript off on a phone, the day archive had no way
// in at all: no day link anywhere in the served HTML.
//
// So the map carries the recent editions itself. A bounded list, not the
// archive: enough that someone without JavaScript can reach a day and walk
// back from there, and the sitemap.xml still serves machines.

const __dirname = dirname(fileURLToPath(import.meta.url));
const read = (p: string) => readFileSync(join(__dirname, '../../src', p), 'utf8');

describe('the site map lists recent editions', () => {
  const page = () => read('components/SitemapPage.vue');

  it('takes the recent days as a prop', () => {
    expect(page()).toMatch(/recentDays/);
  });

  it('renders one link per recent day', () => {
    const s = page();
    expect(s).toMatch(/\brecentDays\b/);
    expect(s).toMatch(/:href="[^"]*\.href"/);
  });

  // The page's prose lives in the dictionaries now, so the promise is read
  // there — and in both editions, since each serves this map at an address of
  // its own.
  it('keeps pointing at the calendar as well, for the days it does not list', () => {
    expect((frFR as Record<string, string>)['sitemap.publications.by-day.after']).toMatch(
      /calendrier/,
    );
    expect((enUS as Record<string, string>)['sitemap.publications.by-day.after']).toMatch(
      /calendar/,
    );
  });
});

describe('the shell feeds the map its days', () => {
  const shell = () =>
    readFileSync(join(__dirname, '../../../nuxt/components/AppShell.vue'), 'utf8');

  it('computes the recent days and passes them down', () => {
    expect(shell()).toMatch(/recentDays/);
  });

  it('builds each day href from the same ymd helper the rest of the shell uses', () => {
    const s = shell();
    const block = s.slice(s.indexOf('recentDays'));
    expect(block).toMatch(/ymd\(/);
  });
});
