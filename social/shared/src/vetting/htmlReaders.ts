import { customHtmlReader } from './customHtmlReader.ts';
import type { HtmlReader } from './htmlReader.ts';

export type HtmlReaderAdapter = 'custom' | 'cheerio';

export const defaultHtmlReader: HtmlReader = customHtmlReader;

export async function htmlReaderFor(adapter: HtmlReaderAdapter = 'custom'): Promise<HtmlReader> {
  if (adapter === 'custom') return defaultHtmlReader;
  const { cheerioHtmlReader } = await import('./cheerioHtmlReader.ts');
  return cheerioHtmlReader;
}
