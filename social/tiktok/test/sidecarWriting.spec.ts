import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The entry point drives a browser, so its wiring is read rather than run.
const source = readFileSync(
  fileURLToPath(new URL('../bin/post-daily-top10.ts', import.meta.url)),
  'utf8',
);

// Whole-line comments only, so the `//` of a URL survives.
const liveCode = (text: string): string =>
  text.replace(/^\s*\/\/.*$/gm, '').replace(/\s+/g, ' ');

const flat = liveCode(source);

const REMOVAL = 'await rm(sidecarPathFor(OUT_DIR, fileBase), { force: true });';

const argumentsOf = (callee: string): string | undefined =>
  flat.match(new RegExp(`await ${callee}\\( ?(.*?) ?\\);`))?.[1];

// The try that writes the caption, and the catch that answers for it.
const writes = flat.match(/try \{ (const captionPath = .*?) \} catch \(e\) \{ (.*?return \d+;) \}/);

describe('the render entry point', () => {
  it('writes the sidecar for every list the fileBase names', () => {
    const caption = argumentsOf('writeCaptionFile');
    const sidecar = argumentsOf('writeSidecarFile');

    expect(caption).toBe('OUT_DIR, fileBase, caption');
    expect(sidecar, 'no sidecar is written').toBeDefined();
    expect(sidecar).toMatch(/^OUT_DIR, fileBase, buildSidecar\(/);
  });

  it('records the pan\'s handles against the ranking the API was asked for', () => {
    expect(flat).toContain(
      // No ranking named, so the client asks for DEFAULT_RANKING.
      'ranked = await client.fetchTop(date, { list, limit: PAGE_ITEMS_PER_PAGE });',
    );
    expect(argumentsOf('writeSidecarFile')).toContain(
      'buildSidecar(column.publications, ranked, { date, list, ranking: DEFAULT_RANKING })',
    );
  });

  it('writes the sidecar after the caption', () => {
    const caption = flat.indexOf('await writeCaptionFile(');
    const sidecar = flat.indexOf('await writeSidecarFile(');

    expect(sidecar).toBeGreaterThan(caption);
  });

  it('fails the run with exit code 14 when the sidecar cannot be written', () => {
    expect(writes, 'no try around the caption write').not.toBeNull();
    expect(writes?.[1]).toContain('await writeSidecarFile(');
    expect(writes?.[2]).toContain('return 14;');
  });

  it('removes the previous run\'s sidecar before anything is captured', () => {
    const removal = flat.indexOf(REMOVAL);
    const capture = flat.indexOf('await captureColumn(');

    expect(removal, 'an earlier sidecar is left in place').toBeGreaterThan(-1);
    expect(capture).toBeGreaterThan(-1);
    expect(removal).toBeLessThan(capture);
  });

  it('asks TikTok for nothing', () => {
    expect(source).not.toMatch(/tiktokapis|refreshAccessToken|publishVideo/);
  });

  it('does not count a statement that is commented out', () => {
    expect(liveCode(`    // ${REMOVAL}\n`)).not.toContain(REMOVAL);
    expect(liveCode(`    ${REMOVAL}\n`)).toContain(REMOVAL);
  });
});
