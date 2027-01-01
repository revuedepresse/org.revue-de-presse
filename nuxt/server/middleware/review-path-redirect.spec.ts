import { describe, expect, it } from 'vitest';
import frenchMap from '../assets/revue-de-l-annee/topic-map.json';
import usMap from '../assets/revue-de-l-annee/topic-map.us.json';
import frenchPresses from '../assets/revue-de-l-annee/two-presses.json';
import usPresses from '../assets/revue-de-l-annee/two-presses.us.json';
import { inSiteVocabulary } from '../../utils/artifact-vocabulary';
import type { PublisherListId } from '../../utils/publisher-lists';
import { holdingsFrom, reviewPathAnswerFor } from './review-path-redirect';

const maps = {
  lists: [...inSiteVocabulary(frenchMap).lists, ...inSiteVocabulary(usMap).lists],
};
const holdings = async (list: PublisherListId) =>
  holdingsFrom(list, maps, list === 'us' ? usPresses : frenchPresses);

const answer = (address: string) => {
  const at = new URL(address, 'https://revue-de-presse.org');
  const query: Record<string, string> = {};
  for (const [name, value] of at.searchParams) query[name] = value;

  return reviewPathAnswerFor(at.pathname, query, holdings);
};

const FR = '/fr-FR/revue-de-l-annee-2026';
const US = '/en-US/year-in-review-2026';
const COOP = `${FR}/medias-societaires-coop-medias`;
const BOTH = 'presse-francaise-et-medias-societaires-coop-medias';
const SITE = 'https://revue-de-presse.org';

// Published already, copied as they were sent.
const SHARED: [string, string | undefined][] = [
  [`${SITE}/fr-FR/revue-de-l-annee-2026`, undefined],
  [
    `${SITE}/fr-FR/revue-de-l-annee-2026/medias-societaires-coop-medias?liste=presse-francaise-et-medias-societaires-coop-medias&onglet=chronologie&sujet=Macron`,
    `${FR}/${BOTH}/chronologie/mot-clef/Macron`,
  ],
  [
    `${SITE}/fr-FR/revue-de-l-annee-2026/medias-societaires-coop-medias?liste=presse-francaise-et-medias-societaires-coop-medias&onglet=carte&sujet=Macron&par=month&semaine=2026-01`,
    `${FR}/${BOTH}/carte/mois/2026-01/mot-clef/Macron`,
  ],
  [
    `${SITE}/fr-FR/revue-de-l-annee-2026/medias-societaires-coop-medias?liste=presse-francaise-et-medias-societaires-coop-medias&onglet=sujets&&par=month&semaine=2026-01`,
    `${FR}/${BOTH}/sujets/mois/2026-01`,
  ],
  [`${SITE}/en-US/year-in-review-2025?onglet=chronologie`, undefined],
  [`${SITE}/en-US/year-in-review-2026?onglet=chronologie`, undefined],
  [`${SITE}/en-US/live`, undefined],
];

describe('a keyword since given a better word', () => {
  it.each([
    [`${US}/topics/keyword/artificial`, `${US}/topics/keyword/AI`],
    [`${US}/map/by-family/keyword/agents`, `${US}/map/by-family/keyword/ICE`],
    [`${US}/timeline/week/2026-11-02/keyword/filed`, `${US}/timeline/week/2026-11-02/keyword/lawsuit`],
    ['/en-US/year-in-review-2025/topics/keyword/Good', '/en-US/year-in-review-2025/topics/keyword/women'],
    [`${US}?onglet=carte&sujet=artificial`, `${US}/map/keyword/AI`],
  ])('%s is found at its new address, in one hop', async (was, is) => {
    expect(await answer(was)).toEqual({ redirect: is });
    expect(await answer(is)).toBeUndefined();
  });
});

describe('a holder the map no longer records', () => {
  it.each([
    [`${FR}/carte/actionnaire/patrick-drahi`, `${FR}/carte`],
    [`${FR}/carte/actionnaire/groupe-rossel`, `${FR}/carte/actionnaire/rossel-france`],
    [`${FR}?onglet=carte&detenteur=madison-cox`, `${FR}/carte`],
  ])('%s leads to %s, in one hop', async (was, is) => {
    expect(await answer(was)).toEqual({ redirect: is });
    expect(await answer(is)).toBeUndefined();
  });

  it('still answers missing for a holder never recorded', async () => {
    expect(await answer(`${FR}/carte/actionnaire/personne-de-tel`)).toEqual({ missing: true });
  });
});

describe('the addresses already shared', () => {
  it.each(SHARED)('%s', async (address, to) => {
    expect(await answer(address)).toEqual(to === undefined ? undefined : { redirect: to });
  });

  // The host appends the query again to a target that carries none.
  it.each(SHARED.filter(([, to]) => to !== undefined))(
    'arrives in one hop, its query put back behind it: %s',
    async (address, to) => {
      expect(await answer(`${to}${new URL(address).search}`)).toBeUndefined();
    },
  );
});

describe('an address in the retired spelling', () => {
  it.each([
    [`${US}?semaine=2026-11-02&onglet=chronologie&sujet=court`, `${US}/timeline/week/2026-11-02/keyword/court`],
    [`${US}?par=semaine&semaine=2026-11-02`, `${US}/timeline/week/2026-11-02`],
    [`${FR}?par=mois&semaine=2026-03`, `${FR}/chronologie/mois/2026-03`],
    [`${FR}?semaine=2026-03`, `${FR}/chronologie/mois/2026-03`],
    [`${FR}?onglet=carte&presse=mediapart.fr`, `${FR}/carte/media/mediapart.fr`],
    [`${FR}?onglet=carte&detenteur=xavier-niel`, `${FR}/carte/actionnaire/xavier-niel`],
    [`${FR}?sujet=d%C3%A9c%C3%A8s&onglet=sujets`, `${FR}/sujets/mot-clef/d%C3%A9c%C3%A8s`],
    [`${FR}?liste=coop-medias`, COOP],
    [`/revue-de-l-annee-2026?onglet=carte`, `${FR}/carte`],
  ])('%s moves to %s', async (from, to) => {
    expect(await answer(from)).toEqual({ redirect: to });
  });

  it('keeps the parameters that are not the review’s', async () => {
    expect(await answer(`${US}?onglet=carte&utm_source=x`)).toEqual({ redirect: `${US}/map?utm_source=x` });
  });

  it('drops what the review does not hold rather than leading to a missing page', async () => {
    expect(await answer(`${US}?onglet=carte&sujet=Gagnez`)).toEqual({ redirect: `${US}/map` });
    expect(await answer(`${US}?onglet=carte&semaine=1999-01-04`)).toEqual({ redirect: `${US}/map` });
  });

  // The host would put the query back and the reader would never arrive.
  it.each([`${US}?semaine=pas-une-date`, `${US}?sujet=Gagnez`, `${US}?utm_source=x`, `${COOP}?liste=coop-medias`])(
    'does not move %s, whose path would stay the same',
    async (address) => {
      expect(await answer(address)).toBeUndefined();
    },
  );
});

describe('an address in the present spelling', () => {
  it('is served as it stands', async () => {
    expect(await answer(`${US}/timeline/week/2026-11-02/keyword/court`)).toBeUndefined();
    expect(await answer(`${FR}/sujets/mot-clef/d%C3%A9c%C3%A8s`)).toBeUndefined();
  });

  it.each([
    `${US}/topics/keyword/Gagnez`,
    `${US}/topics/keyword/tribunal`,
    `${US}/map/outlet/mediapart.fr`,
    `${US}/map/shareholder/xavier-niel`,
    `${FR}/carte/actionnaire/nobody`,
    `${US}/timeline/week/2026-11-03`,
    `${US}/timeline/week/2025-12-01`,
    `${US}/timeline/month/2025-12`,
  ])('is missing when it names what the review does not hold: %s', async (path) => {
    expect(await answer(path)).toEqual({ missing: true });
  });

  it('files the first week of 2026 under 2026, though its Monday is in 2025', async () => {
    expect(await answer(`${US}/timeline/week/2025-12-29`)).toBeUndefined();
    expect(await answer('/en-US/year-in-review-2025/timeline/week/2025-12-29')).toEqual({ missing: true });
  });

  it.each([
    [`${US}/timeline`, US],
    [`${FR}/coop-medias/carte`, `${COOP}/carte`],
  ])('has one spelling: %s', async (from, to) => {
    expect(await answer(from)).toEqual({ redirect: to });
  });

  it('keeps an outlet of one list open under another of the same edition', async () => {
    expect(await answer(`${COOP}/carte/media/afp.com`)).toBeUndefined();
  });

  it('refuses nothing when what the review holds cannot be read', async () => {
    const unread = async (list: PublisherListId) => holdingsFrom(list, undefined, undefined);
    expect(await reviewPathAnswerFor(`${US}/topics/keyword/court`, {}, unread)).toBeUndefined();
  });

  it('is left alone when it is not a view of the review', async () => {
    for (const path of [`${US}.md?onglet=carte`, `${US}/x`, '/fr-FR/2026-12-30?onglet=carte', '/']) {
      expect(await answer(path)).toBeUndefined();
    }
  });
});
