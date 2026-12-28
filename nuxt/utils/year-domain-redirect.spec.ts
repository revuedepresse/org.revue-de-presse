// A year of the review has a domain of its own, so it can be said out loud
// and printed. The name carries nothing but the year: it resolves to the
// site and the site sends the reader to that year's page.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const config = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');

type Rule = { from: string; to: string; status: string; force: string };

const rules = (): Rule[] =>
  [...config.matchAll(/\[\[redirects\]\]([\s\S]*?)(?=\n\[|$)/g)].map((block) => {
    const body = block[1] ?? '';
    const read = (key: string) => body.match(new RegExp(`${key}\\s*=\\s*"?([^"\\n]+)"?`))?.[1]?.trim() ?? '';
    return { from: read('from'), to: read('to'), status: read('status'), force: read('force') };
  });

describe('the year 2025 under its own domain', () => {
  for (const scheme of ['http', 'https']) {
    it(`sends ${scheme} to the French review of 2025, in one hop`, () => {
      const rule = rules().find((one) => one.from.startsWith(`${scheme}://2025.revue-de-presse.org`));

      expect(rule, `no rule for ${scheme}`).toBeDefined();
      expect(rule!.to).toBe('https://revue-de-presse.org/fr-FR/revue-de-l-annee-2025');
      expect(rule!.status).toBe('301');
      // Without force, a path that the site happens to serve wins over the
      // rule and the domain stops being a pure signpost.
      expect(rule!.force).toBe('true');
    });
  }

  it('catches every path under the name, not only its root', () => {
    for (const rule of rules().filter((one) => one.from.includes('2025.revue-de-presse.org'))) {
      expect(rule.from.endsWith('/*'), rule.from).toBe(true);
    }
  });
});
