import { expect, test } from '@playwright/test';

// The flag in the masthead crosses between the two editions while the shell
// stays mounted, so every text that reads the locale must follow the
// crossing. An address that changes while the heading keeps the old language
// is the defect this suite pins down: each page the banner carries, in both
// directions, must land on the counterpart address AND speak the counterpart
// language. The expected headings are the strings each edition's own
// dictionary carries for that page, so a crossing that maps the address
// correctly but leaves the content untranslated fails here even though every
// link looks right.

const PAIRS = [
  ['/fr-FR/mentions-legales', 'Politique de confidentialité', '/en-US/legal-notice', 'Privacy policy'],
  ['/fr-FR/conditions-utilisation', "Conditions d'utilisation", '/en-US/terms-of-use', 'Terms of use'],
  ['/fr-FR/nous-contacter', 'Nous contacter', '/en-US/contact-us', 'Contact us'],
  ['/fr-FR/nous-soutenir', 'Nous soutenir', '/en-US/support-us', 'Support us'],
  ['/fr-FR/accessibilite', 'Accessibilité', '/en-US/accessibility', 'Accessibility'],
  ['/fr-FR/plan-du-site', 'Plan du site', '/en-US/sitemap', 'Site map'],
  ['/fr-FR/sources', 'Sources des brèves', '/en-US/sources', 'Where the dispatches come from'],
  // The French letter page offers a choice between two letters, so it carries
  // the combined heading rather than either letter's own.
  [
    '/fr-FR/lettre-quotidienne',
    "Les lettres d'information des médias français et de Coop-médias",
    '/en-US/daily-newsletter',
    'The US media newsletter',
  ],
] as const;

test.describe('the flag crossing carries the content language', () => {
  for (const [frPath, frHeading, enPath, enHeading] of PAIRS) {
    test(`${frPath} and ${enPath} speak each other's language`, async ({ page }) => {
      await page.goto(frPath);
      await expect(page.locator('h1').first()).toHaveText(frHeading);

      await page.click('a.rdp-edition-switch');
      await page.waitForURL(`**${enPath}`);
      await expect(page.locator('h1').first()).toHaveText(enHeading);

      await page.click('a.rdp-edition-switch');
      await page.waitForURL(`**${frPath}`);
      await expect(page.locator('h1').first()).toHaveText(frHeading);
    });
  }
});
