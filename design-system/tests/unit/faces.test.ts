import { afterEach, describe, expect, it, vi } from 'vitest';
import { faceLoads } from '../../src/utils/faces';

class Probe {
  onload: (() => void) | undefined;
  onerror: (() => void) | undefined;
  naturalWidth = 0;
  set src(url: string) {
    queueMicrotask(() => {
      if (url.includes('gone')) {
        this.onerror?.();
        return;
      }
      this.naturalWidth = 48;
      this.onload?.();
    });
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a face is shown once it is known to arrive', () => {
  // SVG does not report a picture that never arrived: Chrome fires no error
  // on an <image> whose href 404s, so the page asks for it itself.
  it('says yes of a picture that loads', async () => {
    vi.stubGlobal('Image', Probe);
    await expect(faceLoads('https://cdn.example/face.jpg')).resolves.toBe(true);
  });

  it('says no of a picture the server no longer has', async () => {
    vi.stubGlobal('Image', Probe);
    await expect(faceLoads('https://cdn.example/gone.jpg')).resolves.toBe(false);
  });

  it('says yes where there is no browser to ask, so the server renders it', async () => {
    vi.stubGlobal('Image', undefined);
    await expect(faceLoads('https://cdn.example/face.jpg')).resolves.toBe(true);
  });
});
