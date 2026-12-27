import { describe, expect, it } from 'vitest';

import { MANIFEST_TYPE, contentTypeFor, resolveWithin } from './static-serving';

describe('the media type a staged file is served as', () => {
  it('serves a manifest as the type a fetcher accepts', () => {
    expect(contentTypeFor('manifest.webmanifest')).toBe(MANIFEST_TYPE);
  });

  it('serves the icons beside it as images', () => {
    expect(contentTypeFor('icon_512x512.png')).toBe('image/png');
    expect(contentTypeFor('logo.svg')).toBe('image/svg+xml');
  });

  it('does not guess at a type it does not know', () => {
    expect(contentTypeFor('notes.txt')).toBe('application/octet-stream');
    expect(contentTypeFor('no-extension')).toBe('application/octet-stream');
  });

  it('reads the extension whatever its case', () => {
    expect(contentTypeFor('ICON.PNG')).toBe('image/png');
  });
});

describe('resolving a request path inside the staging directory', () => {
  it('resolves a file staged directly in it', () => {
    expect(resolveWithin('/stage', '/manifest.webmanifest')).toBe('/stage/manifest.webmanifest');
  });

  it('ignores a query string', () => {
    expect(resolveWithin('/stage', '/manifest.webmanifest?v=2')).toBe(
      '/stage/manifest.webmanifest',
    );
  });

  it('refuses a path that climbs out', () => {
    expect(resolveWithin('/stage', '/../twa-manifest.json')).toBeUndefined();
    expect(resolveWithin('/stage', '/%2e%2e/twa-manifest.json')).toBeUndefined();
    expect(resolveWithin('/stage', '/../../etc/hosts')).toBeUndefined();
  });

  it('refuses a nested path, the directory being flat', () => {
    expect(resolveWithin('/stage', '/icons/logo.png')).toBeUndefined();
  });

  it('refuses the root, a bare slash naming no file', () => {
    expect(resolveWithin('/stage', '/')).toBeUndefined();
    expect(resolveWithin('/stage', '')).toBeUndefined();
  });

  it('refuses a path carrying a null byte or broken escaping', () => {
    expect(resolveWithin('/stage', '/manifest%00.webmanifest')).toBeUndefined();
    expect(resolveWithin('/stage', '/%ZZ')).toBeUndefined();
  });
});
