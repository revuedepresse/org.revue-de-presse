import { describe, expect, it } from 'vitest';
import { websiteFor } from './websiteFor.ts';

describe('websiteFor', () => {
  it('uses a domain handle as the outlet’s site', () => {
    expect(websiteFor('mediapart.fr')).toBe('mediapart.fr');
  });

  it('drops a subdomain to reach the outlet itself', () => {
    expect(websiteFor('factuel.afp.com')).toBe('afp.com');
  });

  it('keeps a two-part suffix whole rather than calling it the site', () => {
    expect(websiteFor('news.example.co.uk')).toBe('example.co.uk');
  });

  it('has no site to offer for a handle hosted by Bluesky', () => {
    expect(websiteFor('artefr.bsky.social')).toBeNull();
    expect(websiteFor('camillepolloni.bsky.social')).toBeNull();
  });

  it('says nothing for something that is not a domain at all', () => {
    expect(websiteFor('someone')).toBeNull();
  });
});
