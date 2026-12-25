import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

// Theme 14 asks a site to document its own accessibility: what it does for
// someone who needs it, where it falls short, and who to tell. Nothing in the
// app said any of that, so the theme was not partly met — it was absent.
//
// The page states conformance honestly rather than flatteringly: there is no
// audit in valid form yet, which makes the state `non conforme` whatever the
// fixes have achieved, and saying otherwise would be the one failure here
// that matters.

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = join(__dirname, '../../src');
const read = (p: string) => readFileSync(join(src, p), 'utf8');

describe('the accessibility statement (theme 14)', () => {
  it('exists as a page component', () => {
    expect(existsSync(join(src, 'components/AccessibilityPage.vue'))).toBe(true);
  });

  const page = () => read('components/AccessibilityPage.vue');

  it('leads with a heading of its own', () => {
    expect(page()).toMatch(/<h1>/);
  });

  it('states the conformance level it actually has, not one it would like', () => {
    const source = page();
    expect(source).toMatch(/non conforme/i);
    // A rate or a claim of partial conformance without an audit behind it
    // would be the misrepresentation this page exists to avoid.
    expect(source).not.toMatch(/partiellement conforme|totalement conforme/i);
  });

  it('says what has been done and what has not', () => {
    const source = page();
    expect(source).toMatch(/aria-labelledby="acc-done"|id="acc-done"/);
    expect(source).toMatch(/id="acc-limits"/);
  });

  it('gives a way to report a problem', () => {
    expect(page()).toMatch(/mailto:/);
  });

  it('is reachable from the footer of every page', () => {
    expect(read('components/BannerAbout.vue')).toMatch(/data-view="accessibility"/);
  });
});

describe('the declaration after the constellation shipped', () => {
  const grid = () =>
    readFileSync(join(src, '../../ACCESSIBILITY-GRID.md'), 'utf8');

  it('no longer claims the site has no drag, no complex gesture and no motion', () => {
    const src = grid();
    expect(src).not.toContain('Aucune fonctionnalité de glissement');
    expect(src).not.toContain('Aucun geste complexe');
    expect(src).not.toContain('Aucun contenu en mouvement ou clignotant');
    expect(src).not.toContain('aucun mouvement à suspendre');
  });

  it('names the single-pointer alternative the drag required', () => {
    expect(grid()).toMatch(/glissement[\s\S]{0,400}(alternative|bouton)/i);
  });

  it('counts the three criteria that stopped being non applicable', () => {
    const src = grid();
    // 65 applicable + 13.9, 13.11, 13.13 = 68; 61 non applicable - 3 = 58.
    expect(src).toContain('| Conforme | 68 |');
    expect(src).toContain('| Non applicable | 58 |');
    expect(src).toContain('**68/68**');
    expect(src).toContain('| **Total** | **126** |');
  });

  it('states the same applicable count as the grid', () => {
    const page = readFileSync(join(src, 'components/AccessibilityPage.vue'), 'utf8');
    expect(page).toContain("68 s'appliquent");
    expect(page).not.toContain("65 s'appliquent");
  });

  it('still states the site as non conforme, for want of a formal audit', () => {
    // The state was never a score: no known failure is not an audit.
    expect(readFileSync(join(src, 'components/AccessibilityPage.vue'), 'utf8')).toContain(
      'non conforme',
    );
  });
});
