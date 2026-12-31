// @vitest-environment happy-dom
// The shell stays mounted when a reader changes edition, so the locale a
// browser answers with must be reactive: a mounted page reading t() with no
// locale of its own re-renders when setLocale moves.
import { afterEach, describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { setLocale } from '../../src/utils/i18n';
import LegalNoticePage from '../../src/components/LegalNoticePage.vue';

describe('the locale a browser answers with', () => {
  afterEach(() => setLocale('fr-FR'));

  it('re-renders a mounted page when the locale changes', async () => {
    setLocale('fr-FR');
    const page = mount(LegalNoticePage);
    expect(page.text()).toMatch(/Politique de confidentialité/);

    setLocale('en-US');
    await page.vm.$nextTick();

    expect(page.text()).toMatch(/Privacy policy/);
    expect(page.text()).not.toMatch(/Politique de confidentialité/);
  });

  it('answers the locale it was last set to', () => {
    setLocale('en-GB');
    const page = mount(LegalNoticePage);
    expect(page.text()).toMatch(/Privacy policy/);
  });
});
