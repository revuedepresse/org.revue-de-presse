// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TermsOfServicePage from '../../src/components/TermsOfServicePage.vue';
import { setLocale, type Locale } from '../../src/utils/i18n';

afterEach(() => setLocale('fr-FR'));

describe('Article 3 — the studio anyone may use', () => {
  it.each<[Locale, string, string, string]>([
    ['fr-FR', 'ne peut publier que son propre travail', "ni d'y connecter", 'peut être signalée'],
    ['en-US', 'can only post their own work', 'connect an account of their own', 'can be reported'],
    ['en-GB', 'can only post their own work', 'connect an account of their own', 'can be reported'],
  ])('%s says whose work it takes and where to report a video', (locale, rule, former, report) => {
    setLocale(locale);
    const text = mount(TermsOfServicePage).text();

    expect(text).toContain(rule);
    expect(text).toContain(report);
    expect(text).not.toContain(former);
    expect(text).not.toContain('terms.accounts.');
    expect(text).not.toContain('/studio');
  });
});
