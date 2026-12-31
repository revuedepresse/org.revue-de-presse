import { test, expect } from '@playwright/test';
import { appShell } from '../support/selectors';

// Canonical roster mirrored from
//   design-system/src/components/SourcesPage.vue
// which is the source of truth for the visible list; this test guards against
// drift. If a handle, displayName, or external URL changes there, the failure
// here points the reader at the right file to update.
const ROSTER: { handle: string; displayName: string }[] = [
  { handle: 'afp.com',                     displayName: 'Agence France-Presse' },
  { handle: 'arretsurimages.net',          displayName: 'Arrêt sur images' },
  { handle: 'bfmtv.com',                   displayName: 'BFMTV' },
  { handle: 'challengesfr.bsky.social',    displayName: 'Challenges' },
  { handle: 'charliehebdo.fr',             displayName: 'Charlie Hebdo' },
  { handle: 'courrierinter.bsky.social',   displayName: 'Courrier international' },
  { handle: 'franceculture.fr',            displayName: 'France Culture' },
  { handle: 'france24.com',                displayName: 'FRANCE 24' },
  { handle: 'humanite.fr',                 displayName: "l'Humanité" },
  { handle: 'la-croix.com',                displayName: 'La Croix' },
  { handle: 'lavoixdunord.fr',             displayName: 'La Voix du Nord' },
  { handle: 'lefigaro.fr',                 displayName: 'Le Figaro' },
  { handle: 'lecanardenchaine.fr',         displayName: 'Le Canard enchaîné' },
  { handle: 'lemonde.fr',                  displayName: 'Le Monde' },
  { handle: 'afrique.lemonde.fr',          displayName: 'Le Monde Afrique' },
  { handle: 'lepoint.fr',                  displayName: 'Le Point' },
  { handle: 'lesechosfr.bsky.social',      displayName: 'Les Echos' },
  { handle: 'liberation.fr',               displayName: 'Libération' },
  { handle: 'mediapart.fr',                displayName: 'Mediapart' },
  { handle: 'monde-diplomatique.fr',       displayName: 'Le Monde diplomatique' },
  { handle: 'nouvelobs.com',               displayName: 'Le Nouvel Obs' },
  { handle: 'ouest-france.fr',             displayName: 'Ouest-France' },
  { handle: 'pixelsfr.bsky.social',        displayName: 'Pixels | Le Monde' },
  { handle: 'rfi.fr',                      displayName: 'RFI' },
  { handle: 'telerama.bsky.social',        displayName: 'Télérama' },
  { handle: '20minutes.bsky.social',       displayName: '20 minutes' },
  { handle: 'artefr.bsky.social',          displayName: 'ARTE' },
  { handle: 'contexte.com',                displayName: 'Contexte' },
  { handle: 'factuel.afp.com',             displayName: 'AFP Factuel' },
  { handle: 'france3npdc.bsky.social',     displayName: 'France 3 Nord Pas-de-Calais' },
  { handle: 'franceinfo.fr',               displayName: 'franceinfo' },
  { handle: 'franceinter.fr',              displayName: 'France Inter' },
  { handle: 'huffingtonpost.fr',           displayName: 'Le HuffPost' },
  { handle: 'larevuedesmedias.ina.fr',     displayName: 'La Revue des médias' },
  { handle: 'leparisien.fr',               displayName: 'Le Parisien' },
  { handle: 'lexpress.fr',                 displayName: 'L’Express' },
  { handle: 'lvslmedia.bsky.social',       displayName: 'Le Vent Se Lève' },
  { handle: 'numerama.com',                displayName: 'Numerama' },
  { handle: 'radiofrance.fr',              displayName: 'Radio France' },
  { handle: 'sudouest.fr',                 displayName: 'Sud Ouest' },
  { handle: 'usbeketrica.bsky.social',     displayName: 'Usbek & Rica' },
  { handle: 'viastella.bsky.social',       displayName: 'France 3 Corse ViaStella' },
];

const ROSTER_BY_DISPLAY_NAME = [...ROSTER].sort((a, b) =>
  a.displayName.localeCompare(b.displayName, 'fr', { sensitivity: 'base' }),
);

test.describe('/sources', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/sources');
    await expect(appShell(page)).toBeVisible();
    // SourcesPage list renders client-side after AppShell mounts; wait for the
    // first row so reads like .allTextContents() never race the hydration.
    await page.locator('.rdp-sources-page__row').first().waitFor();
  });

  test('renders the article shell with title + intro + footnote', async ({ page }) => {
    const article = page.locator('.rdp-sources-page');
    await expect(article).toBeVisible();
    await expect(article.locator('h1')).toHaveText('Sources des brèves');
    await expect(article.locator('p').first()).toHaveText(
      'Les brèves de publications sont triées par popularité, au choix en fin de journée ou à leur première mesure. ' +
        'Elles proviennent des comptes Bluesky de médias français.',
    );
    await expect(article.locator('#rdp-sources-page-footnote')).toContainText('« Fin de journée »');
    await expect(article.locator('#rdp-sources-page-footnote')).toContainText('« Première mesure »');
  });

  test('lists exactly the 42 canonical media accounts', async ({ page }) => {
    const rows = page.locator('.rdp-sources-page__row');
    await expect(rows).toHaveCount(ROSTER.length);
  });

  test('each row carries an avatar, a display name, and the @handle', async ({ page }) => {
    for (const { handle, displayName } of ROSTER) {
      const row = page.locator(
        `.rdp-sources-page__row[href="https://bsky.app/profile/${handle}"]`,
      );
      await expect(row, `row for ${handle} present`).toBeVisible();
      await expect(row.locator('.rdp-sources-page__name')).toHaveText(displayName);
      await expect(row.locator('.rdp-sources-page__handle')).toHaveText(`@${handle}`);
      const avatar = row.locator('img.rdp-sources-page__avatar');
      await expect(avatar).toBeVisible();
      await expect(avatar).toHaveAttribute('width', '48');
      await expect(avatar).toHaveAttribute('height', '48');
      // An outlet that publishes no picture of its own shows the drawn
      // figure instead; an empty address, which draws the browser's
      // broken-picture mark, is what this still refuses.
      const src = await avatar.getAttribute('src');
      expect(src ?? '').toMatch(
        /^(https:\/\/cdn\.bsky\.app\/img\/avatar_thumbnail\/plain\/did:plc:|data:image\/svg\+xml,)/,
      );
    }
  });

  test('rows are sorted alphabetically (French collation, case-insensitive)', async ({ page }) => {
    const rendered = await page
      .locator('.rdp-sources-page__name')
      .allTextContents();
    const expected = ROSTER_BY_DISPLAY_NAME.map((r) => r.displayName);
    expect(rendered).toEqual(expected);
  });

  test('each row opens the matching Bluesky profile in a new tab', async ({ page }) => {
    const rows = page.locator('.rdp-sources-page__row');
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      await expect(row).toHaveAttribute('target', '_blank');
      const rel = (await row.getAttribute('rel')) ?? '';
      // noopener + noreferrer are required for safe target=_blank navigation.
      expect(rel).toContain('noopener');
      expect(rel).toContain('noreferrer');
      const href = (await row.getAttribute('href')) ?? '';
      expect(href).toMatch(/^https:\/\/bsky\.app\/profile\/[A-Za-z0-9.-]+$/);
    }
  });

  test('"triées par popularité" anchor jumps to the footnote', async ({ page }) => {
    const anchor = page.locator('.rdp-sources-page__internal-link');
    await expect(anchor).toHaveAttribute('href', '#rdp-sources-page-footnote');
    await expect(anchor).toHaveText('triées par popularité');
  });

  test('names itself as its own canonical, with no query', async ({ page }) => {
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toMatch(/\/sources$/);
  });
});

test.describe('the addresses /sources used to answer', () => {
  const cases: [string, string][] = [
    ['/sources?liste=coop-medias', '/sources/medias-societaires-coop-medias'],
    ['/sources?liste=fr-coop-medias', '/sources/presse-francaise-et-medias-societaires-coop-medias'],
    ['/sources/', '/sources'],
    ['/sources/medias-societaires-coop-medias/', '/sources/medias-societaires-coop-medias'],
  ];

  for (const [from, to] of cases) {
    test(`${from} answers a single 301 to ${to}`, async ({ request }) => {
      const response = await request.get(from, { maxRedirects: 0 });
      expect(response.status()).toBe(301);
      expect(response.headers()['location']).toBe(to);
    });
  }

  for (const [from] of cases) {
    test(`${from} lands on a page, not on another redirect`, async ({ request }) => {
      const response = await request.get(from);
      expect(response.status()).toBe(200);
      expect(new URL(response.url()).search).not.toMatch(/\b(liste|classement)=/);
    });
  }

  test('carries what a referrer added through the redirect', async ({ request }) => {
    const response = await request.get('/sources?liste=coop-medias&utm_source=lettre', {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(301);
    expect(response.headers()['location']).toBe('/sources/medias-societaires-coop-medias?utm_source=lettre');
  });

  for (const [query, expected] of [
    ['/sources?liste=fr', '/sources'],
    ['/sources?classement=premiere-mesure', '/sources'],
    ['/sources/medias-societaires-coop-medias?liste=fr', '/sources/medias-societaires-coop-medias'],
    ['/sources/medias-societaires-coop-medias?liste=coop-medias', '/sources/medias-societaires-coop-medias'],
  ] as [string, string][]) {
    test(`${query} is answered by the page, under the canonical ${expected}`, async ({ page }) => {
      const response = await page.goto(query);
      expect(response?.status()).toBe(200);
      expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toMatch(
        new RegExp(`${expected}$`),
      );
    });
  }

  for (const path of [
    '/sources/inconnu',
    '/sources/fr',
    '/sources/fr-coop-medias',
    '/sources/medias-societaires-coop-medias/premiere-mesure',
  ]) {
    test(`${path} answers 404`, async ({ request }) => {
      expect((await request.get(path)).status()).toBe(404);
    });
  }
});

test.describe('/sources/{liste}', () => {
  const rows = (page: import('@playwright/test').Page) => page.locator('.rdp-sources-page__row');
  const handles = async (page: import('@playwright/test').Page) =>
    (await rows(page).locator('.rdp-sources-page__handle').allTextContents()).map((h) => h.trim().replace(/^@/, ''));

  test('coop-medias answers with the Coop-médias roster, naming coop-medias.org as its origin', async ({ page }) => {
    await page.goto('/sources/medias-societaires-coop-medias');
    await expect(appShell(page)).toBeVisible();
    await rows(page).first().waitFor();
    const listed = await handles(page);
    expect(listed).toContain('reporterre.net');
    expect(listed).not.toContain('lemonde.fr');
    await expect(page.locator('.rdp-sources-page a[href="https://www.coop-medias.org/"]').first()).toBeVisible();
  });

  test('both rosters at once answer at the combined address', async ({ page }) => {
    await page.goto('/sources/presse-francaise-et-medias-societaires-coop-medias');
    await expect(appShell(page)).toBeVisible();
    await rows(page).first().waitFor();
    const listed = await handles(page);
    expect(listed).toContain('lemonde.fr');
    expect(listed).toContain('reporterre.net');
    expect(new Set(listed).size).toBe(listed.length);
  });
});
