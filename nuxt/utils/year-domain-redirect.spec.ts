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

describe('a year of the review under its own domain', () => {
  for (const year of ['2025', '2026']) {
    for (const scheme of ['http', 'https']) {
      it(`sends ${scheme} to the French review of ${year}, on its first reading, in one hop`, () => {
        const rule = rules().find((one) =>
          one.from === `${scheme}://${year}.revue-de-presse.org/*`,
        );

        expect(rule, `no rule for ${scheme} ${year}`).toBeDefined();
        expect(rule!.to).toBe(
          `https://revue-de-presse.org/fr-FR/revue-de-l-annee-${year}?onglet=chronologie`,
        );
        expect(rule!.status).toBe('301');
        // Without force, a path that the site happens to serve wins over the
        // rule and the domain stops being a pure signpost.
        expect(rule!.force).toBe('true');
      });
    }

    it(`catches every path under ${year}, not only its root`, () => {
      const under = rules().filter((one) => one.from.includes(`${year}.revue-de-presse.org/*`));

      expect(under.length, `no rules for ${year}`).toBe(2);

      for (const rule of under) expect(rule.from.endsWith('/*'), rule.from).toBe(true);
    });
  }

  for (const scheme of ['http', 'https']) {
    it(`sends ${scheme} /us to the US review of 2026, in one hop`, () => {
      const all = rules();
      const us = all.findIndex((one) => one.from === `${scheme}://2026.revue-de-presse.org/us`);
      const everyPath = all.findIndex((one) => one.from === `${scheme}://2026.revue-de-presse.org/*`);

      expect(us, `no rule for ${scheme}`).toBeGreaterThan(-1);
      expect(all[us]).toMatchObject({
        to: 'https://revue-de-presse.org/en-US/year-in-review-2026?onglet=chronologie',
        status: '301',
        force: 'true',
      });
      // The first rule that matches wins.
      expect(us).toBeLessThan(everyPath);
    });
  }
});
