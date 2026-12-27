import { describe, expect, it } from 'vitest';
import { splitEdition } from '@revue-de-presse/addresses';

// The shell hands the design-system the edition's locale; without it every
// component falls back to French whatever the address says.
const localeForPath = (path: string) => splitEdition(path).locale;

describe('the shell knows which edition it is rendering', () => {
  it('reads en-US from a US address', () => {
    expect(localeForPath('/en-US/live')).toBe('en-US');
    expect(localeForPath('/en-US/2026-12-25/news-of-friday-december-25-2026')).toBe('en-US');
    expect(localeForPath('/en-US')).toBe('en-US');
  });

  it('reads fr-FR from a French address', () => {
    expect(localeForPath('/en-direct')).toBe('fr-FR');
    expect(localeForPath('/2026-12-25/actualites-du-vendredi-25-decembre-2026')).toBe('fr-FR');
    expect(localeForPath('/')).toBe('fr-FR');
  });
});
