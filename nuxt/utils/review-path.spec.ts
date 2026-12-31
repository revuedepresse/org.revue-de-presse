import { describe, expect, it } from 'vitest';
import { parseReviewPath, reviewAddressPath, type ReviewAddress } from './review-path';

const FR = '/fr-FR/revue-de-l-annee-2026';
const US = '/en-US/year-in-review-2026';
const BOTH = 'presse-francaise-et-medias-societaires-coop-medias';

const fr = (over: Partial<ReviewAddress> = {}): ReviewAddress => ({
  year: 2026,
  list: 'presse-francaise',
  ...over,
});
const us = (over: Partial<ReviewAddress> = {}): ReviewAddress => ({ year: 2026, list: 'us', ...over });

const SPELLED: [string, ReviewAddress][] = [
  [FR, fr()],
  [`${FR}/${BOTH}`, fr({ list: BOTH })],
  [`${FR}/carte`, fr({ tab: 'carte' })],
  [`${FR}/chronologie/semaine/2026-11-02`, fr({ tab: 'chronologie', period: { grain: 'semaine', key: '2026-11-02' } })],
  [`${FR}/chronologie/mois/2026-11`, fr({ tab: 'chronologie', period: { grain: 'mois', key: '2026-11' } })],
  [`${FR}/chronologie/mois`, fr({ tab: 'chronologie', grain: 'mois' })],
  [`${FR}/sujets/mot-clef/d%C3%A9c%C3%A8s`, fr({ tab: 'sujets', opened: { kind: 'sujet', name: 'décès' } })],
  [`${FR}/carte/media/mediapart.fr`, fr({ tab: 'carte', opened: { kind: 'presse', name: 'mediapart.fr' } })],
  [`${FR}/carte/actionnaire/xavier-niel`, fr({ tab: 'carte', opened: { kind: 'detenteur', name: 'xavier-niel' } })],
  [
    `${FR}/${BOTH}/carte/mois/2026-01/mot-clef/Macron`,
    fr({ list: BOTH, tab: 'carte', period: { grain: 'mois', key: '2026-01' }, opened: { kind: 'sujet', name: 'Macron' } }),
  ],
  [US, us()],
  [`${US}/map`, us({ tab: 'carte' })],
  [`${US}/topics/keyword/court`, us({ tab: 'sujets', opened: { kind: 'sujet', name: 'court' } })],
  [`${US}/map/outlet/axios.com`, us({ tab: 'carte', opened: { kind: 'presse', name: 'axios.com' } })],
  [
    `${US}/timeline/week/2026-11-02/keyword/court`,
    us({ tab: 'chronologie', period: { grain: 'semaine', key: '2026-11-02' }, opened: { kind: 'sujet', name: 'court' } }),
  ],
  [`${US}/timeline/month/2026-11`, us({ tab: 'chronologie', period: { grain: 'mois', key: '2026-11' } })],
];

describe('the address of one view of the review, as a path', () => {
  it.each(SPELLED)('writes %s', (path, address) => {
    expect(reviewAddressPath(address)).toBe(path);
  });

  it.each(SPELLED)('reads %s back', (path, address) => {
    expect(parseReviewPath(path)).toEqual(address);
  });

  it('leaves out the tab a review opens on when nothing follows it', () => {
    expect(reviewAddressPath(us({ tab: 'chronologie' }))).toBe(US);
  });

  it('names the tab as soon as something follows it', () => {
    expect(reviewAddressPath(us({ period: { grain: 'semaine', key: '2026-11-02' } }))).toBe(
      `${US}/timeline/week/2026-11-02`,
    );
  });

  it('escapes a name that would otherwise read as more path', () => {
    const address = us({ tab: 'sujets', opened: { kind: 'sujet', name: 'a/b?c#d' } });
    expect(parseReviewPath(reviewAddressPath(address))).toEqual(address);
  });

  it.each([
    `${US}/x`,
    `${US}/carte`,
    `${FR}/map`,
    `${US}/timeline/week`,
    `${US}/timeline/week/2026-02-30`,
    `${US}/timeline/week/2026-11`,
    `${US}/timeline/month/2026-11-02`,
    `${US}/topics/keyword`,
    `${US}/topics/keyword/`,
    `${US}/topics/keyword/%E0%A4%A`,
    `${US}/topics/mot-clef/court`,
    `${US}/topics/keyword/court/more`,
    `${US}//topics`,
    `${US}/presse-francaise`,
    `${US}.md`,
    '/fr-FR/year-in-review-2026',
    '/fr-FR/2026-12-30',
  ])('reads nothing in %s', (path) => {
    expect(parseReviewPath(path)).toBeUndefined();
  });
});
