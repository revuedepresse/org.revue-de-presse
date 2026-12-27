import { describe, expect, it, vi } from 'vitest';

// What a bundler leaves in place of node:async_hooks in a browser build: a
// module whose every access throws. `typeof` on an imported binding reads
// that property, so a static import cannot be guarded at the use site — the
// guard is the throw.
vi.mock('node:async_hooks', () => ({
  get AsyncLocalStorage() {
    throw new Error(
      'Module "node:async_hooks" has been externalized for browser ' +
        'compatibility. Cannot access "node:async_hooks.AsyncLocalStorage" ' +
        'in client code.',
    );
  },
}));

describe('the locale module loads where there is no node:async_hooks', () => {
  it('answers with the process-wide locale instead of throwing', async () => {
    const { getLocale, setLocale, t, withLocale } = await import('../../src/utils/i18n');

    setLocale('en-US');

    expect(getLocale()).toBe('en-US');
    expect(withLocale('fr-FR', () => getLocale())).toBe('fr-FR');
    expect(t('alert.empty.no-content-for-date')).toEqual(expect.any(String));
  });
});
