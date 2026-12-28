// The US review is read in English. Every word it shows comes from a view
// model, so a French word reaching one of them reaches the page: the
// screenshot that prompted this guard had English tabs over a French
// heading, French week labels and "relais" under the meters.

import { describe, expect, it } from 'vitest';
import { enterLocale } from '@design-system/utils/i18n';
import { twoPressesViewModel } from './two-presses-view-model';
import type { TwoPressesArtifact } from './two-presses-artifact';

const artifact: TwoPressesArtifact = {
  span: { from: '2025-12-29', to: '2026-12-21' },
  months: [],
  presses: [{ list: 'us', label: 'US media' }],
  weeks: [
    {
      grain: 'week' as const,
      year: 2026,
      index: 1,
      start: '2025-12-29',
      sides: [
        {
          articles: [
            {
              handle: 'nytimes.com',
              text: 'A headline',
              day: '2025-12-30',
              engagement: 6490,
              reposts: 144,
              likes: 495,
              avatar: 'https://cdn.bsky.app/img/avatar/plain/did:plc:h/x@jpeg',
              uri: 'at://did:plc:abc/app.bsky.feed.post/3xyz',
            },
          ],
          articles_count: 70,
          engagement: 6490,
        },
      ],
    },
  ],
};

// Words that only French would put on this page. A label drawn from the
// data (an outlet's name, a quoted post) is not one of them.
const FRENCH = /\b(relais|relayé|semaine|Semaine|Mois|côte à côte|presses|citation|collect(é|e)|Présences|Médias|aucun|rien)\b/;

const everyString = (value: unknown, found: string[] = []): string[] => {
  if (typeof value === 'string') found.push(value);
  else if (Array.isArray(value)) for (const one of value) everyString(one, found);
  else if (value && typeof value === 'object')
    for (const one of Object.values(value)) everyString(one, found);
  return found;
};

describe('the US review in its own language', () => {
  it('says nothing in French in the two-presses view', () => {
    enterLocale('en-US');
    const model = twoPressesViewModel(artifact, { year: 2026 });
    enterLocale('fr-FR');

    const french = everyString(model).filter((text) => FRENCH.test(text));
    expect(french, `French reached the English page: ${french.join(' / ')}`).toEqual([]);
  });

  it('still says it in French for the French review', () => {
    enterLocale('fr-FR');
    const model = twoPressesViewModel(artifact, { year: 2026 });

    expect(everyString(model).some((text) => FRENCH.test(text))).toBe(true);
  });
});
