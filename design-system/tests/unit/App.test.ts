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
    // Once, not once per layout: one tree serves both, so a second copy would
    // be the duplication whose drift this test was written to catch.
    expect(src.match(/currentView === 'newsletter'"[\s\S]*?edition="both"/g)).toHaveLength(1);
    expect(src.match(/currentView === 'newsletter-coop-medias'"[\s\S]*?edition="coop-medias"/g)).toHaveLength(1);
  });
});

describe('App newsletter invitation', () => {
  it('passes showNewsletter to the footer of both layouts', () => {
    const app = readFileSync(join(root, 'src/components/App.vue'), 'utf8');
    const sidebar = readFileSync(join(root, 'src/components/Sidebar.vue'), 'utf8');
    // Through the sidebar on desktop, to BannerAbout on mobile: both chrome
    // pieces take it, and both are in the one tree.
    expect(app.match(/:showNewsletter="showNewsletter"/g)).toHaveLength(2);
    expect(sidebar).toMatch(/:showNewsletter="showNewsletter"/);
  });
});
