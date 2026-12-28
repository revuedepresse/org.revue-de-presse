import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

describe('App newsletter views', () => {
  const vue = () => readFileSync(join(root, 'src/components/App.vue'), 'utf8');

  it('opens /lettre-quotidienne on both letters and /lettre-quotidienne-coop-medias on Coop-médias', () => {
    const src = vue();
    expect(src.match(/currentView === 'newsletter'"[\s\S]*?edition="both"/g)).toHaveLength(1);
    expect(src.match(/currentView === 'newsletter-coop-medias'"[\s\S]*?edition="coop-medias"/g)).toHaveLength(1);
  });
});

describe('App year-review view', () => {
  const vue = () => readFileSync(join(root, 'src/components/App.vue'), 'utf8');

  // The app renders each view once and changes only its chrome between
  // layouts: the sidebar on desktop, the banner and dock on mobile. So the
  // review is dispatched once, and what has to be present in both is the way
  // a reader reaches it.
  it('dispatches the year review exactly once', () => {
    const src = vue();
    expect(src.match(/currentView === 'year-review'[\s\S]*?<YearReviewPage/g)).toHaveLength(1);
    expect(src.match(/<YearReviewPage/g)).toHaveLength(1);
  });

  it('renders the review only when the app was given one', () => {
    // Without the guard the page would render its headings over empty arrays:
    // a review of nothing, rather than the site's own not-found.
    expect(vue().match(/currentView === 'year-review' && !!yearReview/g)).toHaveLength(1);
  });

  it('offers the link on both layouts, and the site map its years', () => {
    // The sidebar carries the link on desktop and the banner does on mobile.
    // A pass-through added to one only leaves the review unreachable for half
    // the site's readers.
    const src = vue();
    expect(src.match(/:yearReviewHref="yearReviewHref"/g), 'both chromes').toHaveLength(2);
    expect(src.match(/:yearReviews="sitemapYearReviews"/g), 'the site map').toHaveLength(1);
  });
});
