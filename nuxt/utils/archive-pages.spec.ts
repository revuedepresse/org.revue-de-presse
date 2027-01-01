import { describe, expect, it } from 'vitest';
import { archiveIsHeld } from './archive-pages';
import { archiveDescriptionFor, archiveTitleFor } from './page-meta-text';

const until = new Date(2026, 4, 12);

describe('a month of the archive', () => {
  it('is a page from the first month collected to the last settled one', () => {
    expect(archiveIsHeld('/fr-FR/archives/2025-03', until)).toBe(true);
    expect(archiveIsHeld('/en-US/archive/2026-05', until)).toBe(true);
    expect(archiveIsHeld('/fr-FR/archives/2025-02', until)).toBe(false);
    expect(archiveIsHeld('/fr-FR/archives/2026-06', until)).toBe(false);
  });

  it('has a title and a description of its own, in its edition’s language', () => {
    const fr = { month: '2026-05', list: 'presse-francaise' } as const;
    const coop = { month: '2026-05', list: 'medias-societaires-coop-medias' } as const;
    const us = { month: '2026-05', list: 'us' } as const;
    expect(archiveTitleFor(fr)).toBe('Archives : mai 2026 — Revue de presse');
    expect(archiveTitleFor(coop)).toBe('Archives : mai 2026 — Coop-médias — Revue de presse');
    expect(archiveTitleFor(us)).toBe('Archive: May 2026 — US press review');
    expect(new Set([fr, coop, us].map(archiveDescriptionFor)).size).toBe(3);
  });
});
