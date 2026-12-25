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

  // Splits the emitted app at the layout boundary. A count over the whole
  // file is not enough: both branches can sit in the desktop block and still
  // count two, which is exactly what happened here once - the mobile layout
  // had no branch at all and the desktop one rendered the page twice.
  const layoutBlocks = () => {
    const src = vue();
    const mobileAt = src.indexOf("layout ?? 'desktop') === 'mobile'");
    expect(mobileAt, 'no mobile layout block found').toBeGreaterThan(0);
    return { desktop: src.slice(0, mobileAt), mobile: src.slice(mobileAt) };
  };

  it('dispatches the year review exactly once in each layout block', () => {
    const { desktop, mobile } = layoutBlocks();
    const branch = /currentView === 'year-review'[\s\S]*?<YearReviewPage/g;
    expect(desktop.match(branch), 'desktop block').toHaveLength(1);
    expect(mobile.match(branch), 'mobile block').toHaveLength(1);
  });

  it('passes the constellation to the review in both layout blocks', () => {
    // Same hazard as the dispatch above: a prop added to the desktop block
    // alone leaves the figure out of the page for everyone on a narrow
    // screen, and the server-rendered markup hides it — the section is in the
    // HTML and hydration takes it away again.
    const { desktop, mobile } = layoutBlocks();
    expect(desktop, 'desktop block').toContain(':constellation="yearReview?.constellation"');
    expect(mobile, 'mobile block').toContain(':constellation="yearReview?.constellation"');
  });

  it('offers the footer link and the site-map entries on both layouts', () => {
    // Same hazard as the dispatch: the sidebar carries the banner on desktop
    // and the app renders it directly on mobile, and the site map is passed
    // its years in each block. A pass-through added to one block only leaves
    // the review unreachable for half the site's readers.
    const { desktop, mobile } = layoutBlocks();
    for (const [name, block] of [['desktop', desktop], ['mobile', mobile]] as const) {
      expect(block.match(/:yearReviewHref="yearReviewHref"/g), name).toHaveLength(1);
      expect(block.match(/:yearReviews="sitemapYearReviews"/g), name).toHaveLength(1);
    }
  });

  it('renders the review only when the app was given one', () => {
    // Without the guard the page would render its headings over empty arrays:
    // a review of nothing, rather than the site's own not-found.
    expect(vue().match(/currentView === 'year-review' && !!yearReview/g)).toHaveLength(2);
    // The same page must not be emitted twice into one block, or a reader gets
    // two of every heading and the document two <h1>s.
    expect(vue().match(/<YearReviewPage/g)).toHaveLength(2);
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
