// An edition with one list has one press. The view read it as two anyway and
// compared it against an absent second, which is how the US timeline came to
// show Libération beside Bonpote under a US address.

import { describe, expect, it } from 'vitest';
import { enterLocale } from '@design-system/utils/i18n';
import { twoPressesViewModel } from './two-presses-view-model';
import type { TwoPressesArtifact } from './two-presses-artifact';

const article = (handle: string, engagement: number) => ({
  handle,
  text: `What ${handle} said`,
  day: '2026-01-02',
  engagement,
  reposts: 10,
  likes: 40,
  avatar: 'https://cdn.bsky.app/img/avatar/plain/did:plc:h/x@jpeg',
  uri: 'at://did:plc:abc/app.bsky.feed.post/3xyz',
});

const oneSided: TwoPressesArtifact = {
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
          articles: [article('nytimes.com', 900), article('npr.org', 700), article('apnews.com', 500)],
          articles_count: 70,
          engagement: 6490,
        },
      ],
    },
  ],
};

describe('a review of one press', () => {
  it('reads one side, not one side and an empty one', () => {
    const model = twoPressesViewModel(oneSided, { year: 2026 });
    const period = model.views[0]?.periods[0];

    expect(period?.sides).toHaveLength(1);
    expect(period?.sides[0]?.label).toBe('US media');
  });

  it('states what it collected rather than a verdict between two', () => {
    enterLocale('en-US');
    const model = twoPressesViewModel(oneSided, { year: 2026 });
    enterLocale('fr-FR');

    const verdict = model.views[0]?.periods[0]?.verdict ?? '';
    expect(verdict).not.toMatch(/alone|equal|more relayed/);
    expect(verdict).toContain('6,490');
  });

  it('names itself for one press', () => {
    enterLocale('en-US');
    const model = twoPressesViewModel(oneSided, { year: 2026 });
    enterLocale('fr-FR');

    expect(model.heading).toBe('The press, week after week');
  });
});
