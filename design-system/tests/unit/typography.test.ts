import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const sources = (from: string): string[] =>
  readdirSync(from).flatMap((entry) => {
    const path = join(from, entry);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(css|vue)$/.test(entry) ? [path] : [];
  });

const asking = /font-family:\s*([^;}]+)/g;

describe('the typography of the design system', () => {
  // A rule that asks for a web font without naming its measured fallback
  // face gets plain Arial until the font lands.
  it('never asks for a web font without the face measured to stand in for it', () => {
    const bare: string[] = [];
    for (const path of sources('src')) {
      const text = readFileSync(path, 'utf-8');
      for (const [, stack = ''] of text.matchAll(asking)) {
        const wants = /\bSignika\b/.test(stack) ? 'Signika' : /\bRoboto\b/.test(stack) ? 'Roboto' : '';
        if (!wants) continue;
        if (stack.includes(`${wants} Fallback`)) continue;
        bare.push(`${path}: ${stack.trim()}`);
      }
    }
    expect(bare).toEqual([]);
  });

  // px does not follow the font size a reader has chosen in their browser.
  // A line box in px over text in rem clips it away when text is scaled.
  it('sizes its text in a unit that follows the reader’s own font size', () => {
    const fixed: string[] = [];
    for (const path of ['src/tokens/tokens.css', 'src/styles/components.css', 'src/styles/year-review.css', 'src/styles/document-page.css']) {
      const text = readFileSync(path, 'utf-8');
      for (const [, declaration = ''] of text.matchAll(
        /(--font-size-[a-z-]+:\s*[^;]+|font-size:\s*[^;}]+|line-height:\s*[^;}]+)/g,
      )) {
        if (!/\d(\.\d+)?px/.test(declaration)) continue;
        // Inside the drawing, px is a viewBox user unit and not a screen
        // measure: it scales with the drawing, so it already follows the
        // reader. These are the sizes the map draws text at; every other px
        // is still refused.
        if (/^font-size:\s*(1\.6|2\.6)px$/.test(declaration.trim())) continue;
        fixed.push(`${path}: ${declaration.trim()}`);
      }
    }
    expect(fixed).toEqual([]);
  });
});
