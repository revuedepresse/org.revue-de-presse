import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

import enUS from '../../src/locales/en-US.json';
import frFR from '../../src/locales/fr-FR.json';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(
  join(__dirname, '../../src/components/LegalNoticePage.vue'),
  'utf8',
);

// Everything the page says now lives in the dictionaries, so that is where
// the policy has to be read. Each edition serves the page at an address of
// its own and a reviewer may follow either one, so both are held to the same
// disclosures rather than only the edition that was reviewed first.
const policyIn = (dict: Record<string, string>): string =>
  Object.entries(dict)
    .filter(([key]) => key.startsWith('legal.'))
    .map(([, value]) => value)
    .join('\n');

const FRENCH = policyIn(frFR as Record<string, string>);
const ENGLISH = policyIn(enUS as Record<string, string>);

// The page is the privacy policy a platform review follows a link to. Until
// 2026-12-13 it said, in full, that the site "ne collecte aucune donnée
// concernant les utilisateurs" — while the site took e-mail addresses for the
// daily letter and the editor's account published through the TikTok API. A
// policy that denies collecting anything cannot describe either, and TikTok
// rejected the link. Meta's Threads review follows a link to the same page,
// and its app settings ask for a deletion-instructions URL besides, so the
// scopes each platform grants and the anchor that URL lands on are both held
// here rather than left to a reviewer's goodwill.
describe('LegalNoticePage content', () => {
  it('no longer claims the site collects nothing at all', () => {
    expect(FRENCH).not.toContain('ne collecte aucune donnée');
  });

  it('describes what the daily letter takes', () => {
    expect(FRENCH).toMatch(/adresse e-mail/i);
    expect(FRENCH).toMatch(/désabonn/i);
    expect(ENGLISH).toMatch(/email address/i);
    expect(ENGLISH).toMatch(/unsubscrib/i);
  });

  it('describes what an error report holds and how long it is kept', () => {
    expect(source).toContain('legal.collected.page-errors');
    expect(source).toContain('legal.retention.page-errors');
    expect(FRENCH).toMatch(/rapport.*navigateur.*fenêtre/i);
    expect(FRENCH).toMatch(/rapports d'erreur sont conservés.*sept jours/i);
    expect(ENGLISH).toMatch(/report.*browser.*window/i);
    expect(ENGLISH).toMatch(/error reports are kept.*seven days/i);
  });

  // The scope names are the platforms' own identifiers, so they read the same
  // in every edition.
  it('names each kind of TikTok data the published scopes give access to', () => {
    for (const scope of ['user.info.basic', 'video.publish']) {
      expect(FRENCH).toContain(scope);
      expect(ENGLISH).toContain(scope);
    }
  });

  it('asks TikTok for nothing the studio does not use', () => {
    expect(FRENCH).not.toMatch(/video\.(list|upload)/);
    expect(ENGLISH).not.toMatch(/video\.(list|upload)/);
  });

  it('says what the studio reads, how long it keeps it and how to leave', () => {
    for (const key of ['platforms.studio.bluesky', 'retention.studio', 'rights.studio']) {
      expect(source).toContain(`legal.${key}`);
    }
    expect(FRENCH).toMatch(/vingt-quatre heures.*trente jours.*quatre-vingt-dix jours/);
    expect(ENGLISH).toMatch(/twenty-four hours.*thirty days.*ninety days/);
    expect(FRENCH).toContain('« Déconnecter TikTok »');
    expect(ENGLISH).toContain('“Disconnect TikTok”');
  });

  it('names each kind of Threads data the requested scopes give access to', () => {
    for (const scope of ['threads_basic', 'threads_content_publish', 'threads_delete']) {
      expect(FRENCH).toContain(scope);
      expect(ENGLISH).toContain(scope);
    }
  });

  it('anchors the deletion instructions a review form can be pointed at', () => {
    expect(source).toContain('id="suppression-des-donnees"');
  });

  it('says how access is withdrawn and what that erases', () => {
    expect(FRENCH).toMatch(/révoqu/i);
    expect(FRENCH).toMatch(/supprim/i);
    expect(ENGLISH).toMatch(/revok/i);
    expect(ENGLISH).toMatch(/delet/i);
  });

  it('keeps a reachable address for exercising those rights', () => {
    expect(source).toContain('contact@revue-de-presse.org');
  });
});
