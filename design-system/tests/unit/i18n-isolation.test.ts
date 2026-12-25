import { describe, expect, it } from 'vitest';
import { t, withLocale } from '../../src/utils/i18n';

describe('a locale belongs to one rendering, not to the process', () => {
  it('does not let one rendering change what another is saying', async () => {
    // Two SSR requests in flight at once. Before withLocale, the second
    // caller's setLocale() reached into the first one's half-rendered page.
    const french = withLocale('fr-FR', async () => {
      const before = t('alert.empty.no-content-for-date');
      await new Promise((resolve) => setTimeout(resolve, 10));
      return [before, t('alert.empty.no-content-for-date')];
    });
    const english = withLocale('en-GB', async () => t('alert.empty.no-content-for-date'));

    const [[before, after], englishText] = await Promise.all([french, english]);

    expect(before).toBe(after);
    expect(after).not.toBe(englishText);
  });
});
