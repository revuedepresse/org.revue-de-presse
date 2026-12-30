import { describe, expect, it, vi } from 'vitest';

vi.mock('cheerio', () => {
  throw new Error('cheerio loaded on the default path');
});

describe('the default HTML reader', () => {
  it('loads gathering without cheerio', async () => {
    const { customHtmlReader } = await import('./customHtmlReader.ts');
    const { defaultHtmlReader } = await import('./htmlReaders.ts');

    expect(defaultHtmlReader).toBe(customHtmlReader);
    await expect(import('./gather.ts')).resolves.toBeDefined();
  });
});
