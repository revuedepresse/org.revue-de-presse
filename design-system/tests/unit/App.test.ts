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
  const vue = () => readFileSync(join(root, 'output/vue/src/components/App.vue'), 'utf8');

  it('dispatches the year review once per layout', () => {
    // The dispatch is written twice, once for desktop and once for mobile. A
    // branch added to one block and not the other renders a blank page for
    // half the site's readers, and only a count catches that.
    expect(vue().match(/currentView === 'year-review'[\s\S]*?<YearReviewPage/g)).toHaveLength(2);
  });

  it('offers the footer link and the site-map entries on both layouts', () => {
    // Same hazard as the dispatch: the sidebar carries the banner on desktop
    // and the app renders it directly on mobile, and the site map is passed
    // its years in each block. A pass-through added to one block only leaves
    // the review unreachable for half the site's readers.
    expect(vue().match(/:yearReviewHref="yearReviewHref"/g)).toHaveLength(2);
    expect(vue().match(/:yearReviews="sitemapYearReviews"/g)).toHaveLength(2);
  });

  it('renders the review only when the app was given one', () => {
    // Without the guard the page would render its headings over empty arrays:
    // a review of nothing, rather than the site's own not-found.
    expect(vue().match(/currentView === 'year-review' && !!yearReview/g)).toHaveLength(2);
  });
});

describe('App newsletter invitation', () => {
  it('passes showNewsletter to the footer of both layouts', () => {
    const app = readFileSync(join(root, 'src/components/App.vue'), 'utf8');
    const sidebar = readFileSync(join(root, 'src/components/Sidebar.vue'), 'utf8');
    // Twice: the sidebar on desktop, BannerAbout on mobile.
    expect(app.match(/:showNewsletter="showNewsletter"/g)).toHaveLength(2);
    expect(sidebar).toMatch(/:showNewsletter="showNewsletter"/);
  });
});
