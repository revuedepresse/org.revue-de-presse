import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

// A PNG's top-left pixel. Whatever row filter the encoder chose, the first
// pixel of the first row has no left, above or above-left neighbour, so every
// filter resolves to the stored byte.
const topLeftPixel = (url: URL) => {
  const png = readFileSync(fileURLToPath(url));
  const parts: Buffer[] = [];
  let head: { depth: number; colour: number; interlace: number } | undefined;
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    const type = png.toString('ascii', at + 4, at + 8);
    const body = png.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR')
      head = { depth: body.readUInt8(8), colour: body.readUInt8(9), interlace: body.readUInt8(12) };
    if (type === 'IDAT') parts.push(body);
    at += length + 12;
  }
  if (head?.depth !== 8 || head.interlace !== 0) throw new Error(`unsupported PNG: ${url}`);
  const pixels = inflateSync(Buffer.concat(parts));
  const [red, green, blue, alpha] = [1, 2, 3, 4].map((at) => pixels.readUInt8(at)) as [
    number,
    number,
    number,
    number,
  ];
  return {
    hex: `#${[red, green, blue].map((c) => c.toString(16).padStart(2, '0')).join('')}`,
    // Colour type 2 is RGB, which carries no alpha channel at all.
    opaque: head.colour === 2 || alpha === 255,
  };
};

const pngSize = (url: URL) => {
  const png = readFileSync(fileURLToPath(url));

  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
};

type ManifestIcon = { src: string; sizes: string; type: string; purpose: string };

const read = (path: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8'));

const webManifest = read('../public/manifest.webmanifest');
const twaManifest = read('../twa-manifest.json');

const ORIGIN = 'https://revue-de-presse.org';
describe('launcher shortcuts', () => {
  // One shortcut per list. The two beyond the French media were held back
  // while those lists were still behind ?apercu=1; they are public now, and
  // each has an address of its own that opens it directly.
  it('open each list from the installed web app', () => {
    expect(webManifest.shortcuts.map((s: { url: string }) => s.url)).toEqual([
      '/fr-FR',
      '/fr-FR?liste=coop-medias',
      '/fr-FR?liste=fr-coop-medias',
    ]);
    for (const shortcut of webManifest.shortcuts) {
      // Android launcher limits: long label up to 25 characters, short label up to 10.
      expect(shortcut.name.length).toBeLessThanOrEqual(25);
      expect(shortcut.short_name.length).toBeLessThanOrEqual(10);
      expect(shortcut.icons[0]).toMatchObject({ sizes: '96x96', type: 'image/png' });
    }
  });

  it('are the same in the Android app as in the web manifest', () => {
    expect(
      twaManifest.shortcuts.map((s: { name: string; shortName: string; url: string; chosenIconUrl: string }) => ({
        name: s.name,
        short_name: s.shortName,
        url: s.url,
        icon: s.chosenIconUrl,
      })),
    ).toEqual(
      webManifest.shortcuts.map((s: { name: string; short_name: string; url: string; icons: { src: string }[] }) => ({
        name: s.name,
        short_name: s.short_name,
        url: ORIGIN + s.url,
        icon: ORIGIN + s.icons[0]?.src,
      })),
    );
  });
});

describe('Android app version', () => {
  // Three fields carry it, and Play rejects an upload whose code does not
  // exceed the last one. The bump before this left appVersion behind.
  it('moves to 33, the version of the bundle built for Play', () => {
    expect(twaManifest.appVersionCode).toBe(33);
    expect(twaManifest.appVersionName).toBe('33');
    expect(twaManifest.appVersion).toBe('33');
  });

  it('carries the same number in all three fields', () => {
    expect(String(twaManifest.appVersionCode)).toBe(twaManifest.appVersionName);
    expect(twaManifest.appVersion).toBe(twaManifest.appVersionName);
  });

  // Play's automatic protection (the integrity check it adds to the uploaded
  // bundle) refuses anything below 24, so the floor is Android 7.0 Nougat.
  it('keeps the minimum SDK at the floor Play automatic protection requires', () => {
    expect(twaManifest.minSdkVersion).toBeGreaterThanOrEqual(24);
  });
});

describe('splash screen', () => {
  // The splash paints background_color and centres the icon on it. This icon is
  // a full-bleed opaque tile, so every background but the tile's own colour
  // shows the tile's edges as a square. The expected colour is read from the
  // PNG, so neither recolouring the icon nor repointing the manifest at another
  // one can leave the background behind.
  const iconSource = webManifest.icons.find((i: { purpose: string }) => i.purpose === 'any')?.src;
  const tile = topLeftPixel(new URL(`../public${iconSource}`, import.meta.url));

  it('paints the background in the icon tile\'s own colour', () => {
    expect(tile.opaque).toBe(true);
    expect(webManifest.background_color.toLowerCase()).toBe(tile.hex);
  });

  // bubblewrap rewrites twa-manifest.json on every build and uppercases the
  // hex it finds there, so these compare case-blind.
  it('is the same colour in the Android app', () => {
    expect(twaManifest.backgroundColor.toLowerCase()).toBe(
      webManifest.background_color.toLowerCase(),
    );
  });

  it('draws the Android splash from that same icon', () => {
    expect(twaManifest.iconUrl).toBe(ORIGIN + iconSource);
  });

  it('keeps the brand colour on the toolbar, which is not the splash', () => {
    expect(webManifest.theme_color).toBe('#006663');
    expect(twaManifest.themeColor.toLowerCase()).toBe(webManifest.theme_color.toLowerCase());
  });
});

describe('installing the web app', () => {
  const withPurpose = (purpose: string) =>
    (webManifest.icons as ManifestIcon[]).filter((icon) => icon.purpose === purpose);

  it('offers both sizes an installable app is asked for', () => {
    const sizes = withPurpose('any').map((icon) => icon.sizes);

    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
  });

  it('names itself for a launcher rather than repeating the address', () => {
    expect(webManifest.short_name).not.toContain('revue-de-presse.org');
    expect(webManifest.short_name.length).toBeLessThanOrEqual(15);
    expect(webManifest.short_name).toBe(twaManifest.name);
  });

  it('carries the identity and the scope an installed app is keyed by', () => {
    expect(webManifest.id).toBe('/');
    expect(webManifest.scope).toBe('/');
    expect(webManifest.start_url.startsWith(webManifest.scope)).toBe(true);
    expect(twaManifest.fullScopeUrl).toBe(ORIGIN + webManifest.scope);
  });

  it('declares every icon at the size its file really is', () => {
    for (const icon of webManifest.icons as ManifestIcon[]) {
      const { width, height } = pngSize(new URL(`../public${icon.src}`, import.meta.url));

      expect(`${width}x${height}`).toBe(icon.sizes);
    }
  });
});

describe('the icon a launcher masks', () => {
  const maskable = (webManifest.icons as ManifestIcon[]).filter(
    (icon) => icon.purpose === 'maskable',
  );

  it('is a single tile that is opaque to its edge', () => {
    expect(maskable).toHaveLength(1);
    expect(topLeftPixel(new URL(`../public${maskable[0]?.src}`, import.meta.url)).opaque).toBe(
      true,
    );
  });

  it('is the one the Android app masks', () => {
    expect(twaManifest.maskableIconUrl).toBe(ORIGIN + maskable[0]?.src);
  });

  it('is not the monochrome one, which the Android app keeps for its own slot', () => {
    const monochrome = (webManifest.icons as ManifestIcon[]).filter(
      (icon) => icon.purpose === 'monochrome',
    );

    expect(monochrome).toHaveLength(1);
    expect(monochrome[0]?.src).not.toBe(maskable[0]?.src);
    expect(twaManifest.monochromeIconUrl).toBe(ORIGIN + monochrome[0]?.src);
  });
});

describe('the manifest as the content network serves it', () => {
  it('is typed as a manifest rather than as bytes', () => {
    const netlify = readFileSync(fileURLToPath(new URL('../netlify.toml', import.meta.url)), 'utf8');

    expect(netlify).toMatch(
      /for = "\/manifest\.webmanifest"[\s\S]{0,160}application\/manifest\+json/,
    );
  });
});
