import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { t } from '../../src/utils/i18n';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');
const source = (file: string) => readFileSync(join(root, 'src/components', file), 'utf8');

// Changing edition routes in the page rather than reloading it, so the shell
// stays mounted and Vue re-renders only what has a reactive reason to. The
// intro card had none: no props, one `t()` read at mount. A reader who
// crossed from the French edition kept its sentence on the US page.
describe('the card that introduces the project', () => {
  it('is given the edition it renders in, which is what re-renders it', () => {
    expect(source('App.vue')).toMatch(/<IntroCard\s+:locale="locale"/);
  });

  it('reads its sentence in that edition, not in whichever was entered last', () => {
    const card = source('IntroCard.vue');
    expect(card).toMatch(/locale\?: Locale/);
    expect(card).toMatch(/t\("intro-card\.body",\s*undefined,\s*(props\.)?locale\)/);
  });

  it('has a sentence to read in each edition', () => {
    expect(t('intro-card.body', undefined, 'en-US')).toMatch(/independent civic project/);
    expect(t('intro-card.body', undefined, 'fr-FR')).toMatch(/projet citoyen/);
  });
});
