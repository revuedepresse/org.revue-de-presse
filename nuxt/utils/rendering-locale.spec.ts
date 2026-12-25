import { describe, expect, it } from 'vitest';
import { enterLocale, t } from '@design-system/utils/i18n';
import { localeForPath } from './rendering-locale';

describe('the language an address is read in', () => {
  it('reads a US address in US English', () => {
    expect(localeForPath('/en-US')).toBe('en-US');
    expect(localeForPath('/en-US/live')).toBe('en-US');
    expect(localeForPath('/en-US/2026-12-25/news-of-friday-december-25-2026')).toBe('en-US');
  });

  it('reads every other address in French', () => {
    expect(localeForPath('/')).toBe('fr-FR');
    expect(localeForPath('')).toBe('fr-FR');
    expect(localeForPath('/en-direct')).toBe('fr-FR');
    expect(localeForPath('/sources')).toBe('fr-FR');
  });

  it('is not fooled by a segment that merely begins like the prefix', () => {
    expect(localeForPath('/en-USA')).toBe('fr-FR');
  });

  it('answers in the language the render entered', () => {
    enterLocale('en-US');
    expect(t('offline.notice.title')).toBe('Offline');
    expect(t('footer.about.sources')).toBe('Sources');
    expect(t('live.see-yesterday')).toBe('See yesterday');
  });
});
