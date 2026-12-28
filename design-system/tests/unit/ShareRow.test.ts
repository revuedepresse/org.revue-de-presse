// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ShareRow from '../../src/components/ShareRow.vue';
import { styleSheet } from './_styles';

const props = {
  url: 'https://revue-de-presse.org/revue-de-l-annee-2026',
  text: 'La revue de l’année 2026',
};

describe('a reader passes the review on', () => {
  it('offers each way with the page it carries already written in', () => {
    const page = mount(ShareRow, { props });
    const where = (name: string) => page.find(`[data-test="share-${name}"]`).attributes('href');

    expect(where('bluesky')).toContain(encodeURIComponent(props.url));
    expect(where('bluesky')).toContain('bsky.app');
    expect(where('whatsapp')).toContain('wa.me');
    expect(where('whatsapp')).toContain(encodeURIComponent(props.url));
    expect(where('signal')).toContain(encodeURIComponent(props.url));
    expect(where('deltachat')).toContain(encodeURIComponent(props.url));
  });

  it('names each way for anyone who cannot see its mark', () => {
    const page = mount(ShareRow, { props });
    expect(page.find('[data-test="share-bluesky"]').text()).toContain('Bluesky');
    expect(page.find('[data-test="share-deltachat"]').text()).toContain('Delta Chat');
    // Seven places to send it, and the link itself.
    expect(page.findAll('.rdp-share__way svg').length).toBe(8);
    expect(page.find('[data-test="share-mastodon"]').text()).toContain('Mastodon');
    expect(page.find('[data-test="share-linkedin"]').text()).toContain('LinkedIn');
    expect(page.find('[data-test="share-copy"]').text()).toContain('Copier le lien');
  });

  it('leaves nothing to press when there is no address to pass on', () => {
    const page = mount(ShareRow, { props: { url: '', text: 'x' } });
    expect(page.findAll('.rdp-share__way').length).toBe(0);
  });
});

describe('the review ends with a way to pass it on', () => {
  it('stands between the page and its footer', async () => {
    const ReviewFrame = (await import('../../src/components/ReviewFrame.vue')).default;
    const page = mount(ReviewFrame, {
      props: { shareUrl: 'https://revue-de-presse.org/revue-de-l-annee-2026', shareText: 'R' },
    });
    expect(page.find('[data-test="share-bluesky"]').exists()).toBe(true);
  });

  it('says nothing where no address was given', async () => {
    const ReviewFrame = (await import('../../src/components/ReviewFrame.vue')).default;
    const page = mount(ReviewFrame, {});
    expect(page.find('.rdp-share').exists()).toBe(false);
  });
});

describe('the invitation names the year it is passing on', () => {
  it('says which review a reader is sharing', () => {
    const page = mount(ShareRow, { props: { ...props, year: 2026 } });
    expect(page.find('.rdp-share__lead').text()).toBe('Partagez la revue de l’année 2026 :');
  });
});

describe('posting it and handing it on are two rows', () => {
  it('offers the link beside the networks, and the messengers under them', () => {
    const page = mount(ShareRow, { props });
    const named = (where: string) =>
      page
        .find(`[data-test="${where}"]`)
        .findAll('.rdp-share__way')
        .map((way) => way.text().trim());

    // Copying the link is how a reader shares it anywhere else, so it
    // stands with the networks rather than at the end of the messengers.
    expect(named('share-social')).toEqual(['Bluesky', 'Mastodon', 'LinkedIn', 'Copier le lien']);
    expect(named('share-direct')).toEqual(['WhatsApp', 'Signal', 'Delta Chat', 'E-mail']);
  });
});

describe('the ways are a single step apart, row to row', () => {
  it('puts the same separation between the rows as inside one', () => {
    const sheet = readFileSync(join(__dirname, '../../src/styles/components.css'), 'utf8');
    const rows = sheet.indexOf('.rdp-share__ways + .rdp-share__ways {');
    expect(rows, 'the second row is pushed down').toBeGreaterThan(-1);
    expect(sheet.slice(rows, sheet.indexOf('}', rows) + 1)).toMatch(
      /margin-block-start:\s*var\(--separation-1\)/,
    );
    const ways = sheet.indexOf('.rdp-share__ways {');
    expect(sheet.slice(ways, sheet.indexOf('}', ways) + 1)).toMatch(/gap:\s*var\(--separation-1\)/);
  });
});

describe('the ways to share are cut to one width', () => {
  // The share row's rules live in the sheet the whole system shares.
  const styles = (): string => styleSheet();

  it('lays each row of ways out on one set of tracks', () => {
    const row = styles().slice(styles().indexOf('.rdp-share__ways {'));
    const rule = row.slice(0, row.indexOf('}') + 1);

    expect(rule).toMatch(/display: grid/);
    // auto-fill, not auto-fit: a row of three would stretch to fill the line
    // under auto-fit and come out wider than the row of five beneath it.
    expect(rule).toMatch(/repeat\(auto-fill, minmax\(min\(100%, 10rem\), 1fr\)\)/);
  });

  it('lets a way fill the track it is given', () => {
    expect(styles()).toMatch(/\.rdp-share__ways > li \{[^}]*display: grid/);
    expect(styles()).toMatch(/\.rdp-share__way \{[^}]*justify-content: center/);
  });
});
