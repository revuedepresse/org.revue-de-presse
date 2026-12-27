import { describe, expect, it } from 'vitest';
import { captureUrlFor } from '../src/render/captureUrl.ts';

const DAY = '2026-12-15';
const DATED = `fr-FR/${DAY}/actualites-du-mardi-15-decembre-2026`;

describe('captureUrlFor', () => {
  it('captures the French media reading at its canonical path, with no redirect to follow', () => {
    expect(captureUrlFor('https://revue-de-presse.org', DAY, 'fr')).toBe(
      `https://revue-de-presse.org/${DATED}`,
    );
  });

  it('names another list by path segment, as the site now addresses it', () => {
    expect(captureUrlFor('https://revue-de-presse.org', DAY, 'coop-medias')).toBe(
      `https://revue-de-presse.org/${DATED}/medias-societaires-coop-medias`,
    );
  });

  it('does not double the separator when the base carries a trailing slash', () => {
    expect(captureUrlFor('https://revue-de-presse.org/', DAY, 'fr')).toBe(
      `https://revue-de-presse.org/${DATED}`,
    );
  });
});
