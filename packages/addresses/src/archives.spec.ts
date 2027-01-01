import { describe, expect, it } from 'vitest';
import { archiveDays, archiveMonths, archivePath, counterpartPath, parseArchivePath } from './addresses';
import { readableMonth } from './dates';

const until = new Date(2025, 4, 12);

describe('the address of a month', () => {
  it('names the list only when it is not the default', () => {
    expect(archivePath({ month: '2025-04', list: 'presse-francaise' })).toBe('/archives/2025-04');
    expect(archivePath({ month: '2025-04', list: 'us' })).toBe('/en-US/archive/2025-04');
    expect(archivePath({ month: '2025-04', list: 'medias-societaires-coop-medias' })).toBe(
      '/archives/2025-04/medias-societaires-coop-medias',
    );
  });

  it('is read back as it was written', () => {
    for (const list of ['presse-francaise', 'medias-societaires-coop-medias', 'us'] as const) {
      expect(parseArchivePath(archivePath({ month: '2025-04', list }))).toEqual({ month: '2025-04', list });
    }
    expect(parseArchivePath('/fr-FR/archives/2025-04')?.list).toBe('presse-francaise');
  });

  it('is nothing for another word, month or list', () => {
    for (const path of [
      '/archives',
      '/archives/2025-13',
      '/archives/2025-4',
      '/archives/2025-04/',
      '/archives/2025-04/inconnue',
      '/en-US/archives/2025-04',
      '/en-US/archive/2025-04/medias-societaires-coop-medias',
    ]) {
      expect(parseArchivePath(path), path).toBeUndefined();
    }
  });

  it('crosses to the same month of the other edition', () => {
    expect(counterpartPath('/fr-FR/archives/2025-04/medias-societaires-coop-medias', 'en-US')).toBe(
      '/en-US/archive/2025-04',
    );
    expect(counterpartPath('/fr-FR/archives/2024-04', 'en-US')).toBe('/en-US');
  });

  it('is named in the words of its edition', () => {
    expect(readableMonth('2025-08', 'fr-FR')).toBe('août 2025');
    expect(readableMonth('2025-08', 'en-US')).toBe('August 2025');
  });
});

describe('what the archive holds', () => {
  it('is every month from the first day collected to the last settled one', () => {
    expect(archiveMonths('presse-francaise', until)).toEqual(['2025-03', '2025-04', '2025-05']);
  });

  it('is the settled days of a month, and no other', () => {
    const days = (month: string) => archiveDays({ month, list: 'presse-francaise' }, until);
    expect(days('2025-03')[0]).toBe('2025-03-04');
    expect(days('2025-04')).toHaveLength(30);
    expect(days('2025-05').at(-1)).toBe('2025-05-12');
    expect(days('2025-06')).toEqual([]);
  });
});
