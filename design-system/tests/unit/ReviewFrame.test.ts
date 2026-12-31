// @vitest-environment happy-dom
import { describe, expect, it, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import ReviewFrame from '../../src/components/ReviewFrame.vue';

const connection = (online: boolean): void => {
  Object.defineProperty(window.navigator, 'onLine', { value: online, configurable: true });
};

afterEach(() => connection(true));

describe('ReviewFrame — what the accessibility statement promises every page', () => {
  it('offers the skip link first, pointing at the page’s own main region', () => {
    const page = mount(ReviewFrame, { slots: { default: '<main id="contenu-principal">la revue</main>' } });
    const link = page.find('a');
    expect(link.text()).toContain('contenu principal');
    expect(link.attributes('href')).toBe('#contenu-principal');
  });

  it('is recognisable as the app’s frame, as every other page is', () => {
    const page = mount(ReviewFrame);
    expect(page.attributes('data-testid')).toBe('app-shell');
  });

  it('offers the way back to the site above the review, not only under it', () => {
    const page = mount(ReviewFrame, {
      slots: { default: '<main id="contenu-principal">le-contenu-lu</main>' },
    });
    const back = page.find('[data-test="back-to-site"]');
    expect(back.exists()).toBe(true);
    expect(back.attributes('href')).toBe('/');
    expect(back.text()).toContain('revue-de-presse.org');
    expect(page.html().indexOf('back-to-site')).toBeLessThan(page.html().indexOf('le-contenu-lu'));
  });

  it('names its own region, so a reader can leave the review for the site', () => {
    const page = mount(ReviewFrame);
    const foot = page.find('footer');
    expect(foot.exists()).toBe(true);
    expect(foot.attributes('aria-label')).toBeTruthy();
    expect(foot.html()).toContain('href="/"');
    expect(foot.html()).toContain('href="/accessibilite"');
  });
});

describe('ReviewFrame — telling the reader when the network is gone', () => {
  it('says nothing to a connected reader', () => {
    connection(true);
    const page = mount(ReviewFrame);
    expect(page.find('.rdp-offline-notice').exists()).toBe(false);
  });

  it('says so to a reader who arrives with no connection', async () => {
    connection(false);
    const page = mount(ReviewFrame);
    await page.vm.$nextTick();
    expect(page.find('.rdp-offline-notice').exists()).toBe(true);
  });

  it('says so as soon as the connection goes, and stops when it returns', async () => {
    connection(true);
    const page = mount(ReviewFrame, { attachTo: document.body });
    connection(false);
    window.dispatchEvent(new Event('offline'));
    await page.vm.$nextTick();
    expect(page.find('.rdp-offline-notice').exists()).toBe(true);
    connection(true);
    window.dispatchEvent(new Event('online'));
    await page.vm.$nextTick();
    expect(page.find('.rdp-offline-notice').exists()).toBe(false);
  });
});

describe('the review says whose site it is, and what else it is read in', () => {
  it('carries the mark beside the way back, where a masthead goes', () => {
    const page = mount(ReviewFrame, { props: { locale: 'fr-FR' as const } });
    const mark = page.find('[data-test="site-mark"]');

    expect(mark.exists(), 'the review carries the site’s mark').toBe(true);
    expect(mark.attributes('src')).toContain('logo-revue-de-presse');
    // Decorative: the link beside it already names the site, and a reader
    // hearing the name twice learns nothing the second time.
    expect(mark.attributes('alt')).toBe('');
  });

  it('offers the other edition’s review when there is one', () => {
    const page = mount(ReviewFrame, {
      props: {
        locale: 'fr-FR' as const,
        otherEdition: { href: '/en-US/year-in-review-2026', locale: 'en-US' as const },
      },
    });
    const across = page.find('[data-test="other-edition"]');

    expect(across.exists()).toBe(true);
    expect(across.attributes('href')).toBe('/en-US/year-in-review-2026');
    expect(across.attributes('hreflang')).toBe('en-US');
  });

  it('offers none when the other edition has no review of that year', () => {
    const page = mount(ReviewFrame, { props: { locale: 'fr-FR' as const } });

    expect(page.find('[data-test="other-edition"]').exists()).toBe(false);
  });
});
