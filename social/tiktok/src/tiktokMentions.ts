import type { MentionedAccount } from '@revue-de-presse/social-shared/mentionedAccount';

export type TikTokAccount = MentionedAccount;

export const MAX_DAYS_SINCE_LAST_POST = 30;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const TIKTOK_ACCOUNTS: Record<string, TikTokAccount> = {
  'humanite.fr': {
    username: 'lhumanitefr',
    verified: true,
    evidence: 'https://www.youtube.com/user/humanitefr',
    lastPostedOn: '2026-12-18',
  },
  'mediapart.fr': {
    username: 'mediapartfr',
    verified: true,
    evidence: 'https://www.youtube.com/user/mediapart',
    lastPostedOn: '2026-12-17',
  },
  'lemonde.fr': {
    username: 'lemondefr',
    verified: true,
    evidence: 'https://www.lemonde.fr/',
    lastPostedOn: '2026-12-18',
  },
  'liberation.fr': {
    username: 'liberation.fr',
    verified: true,
    evidence: 'https://www.youtube.com/@liberation',
    lastPostedOn: '2026-12-18',
  },
  'afp.com': {
    username: 'afpfr',
    verified: true,
    evidence: 'https://linktr.ee/afpfr',
    lastPostedOn: '2026-12-18',
  },
  'franceculture.fr': {
    username: 'franceculture',
    verified: true,
    evidence: 'https://www.franceculture.fr/',
    lastPostedOn: '2026-12-16',
  },
  'artefr.bsky.social': {
    username: 'artefr',
    verified: true,
    evidence: 'https://www.arte.tv/fr/',
    lastPostedOn: '2026-12-18',
  },
  'franceinfo.fr': {
    username: 'franceinfo',
    verified: true,
    evidence: 'https://www.franceinfo.fr/',
    lastPostedOn: '2026-12-18',
  },
  'rfi.fr': {
    username: 'rfi',
    verified: true,
    evidence: 'https://rfi.my/TKfr',
    lastPostedOn: '2026-12-18',
  },
  'telerama.bsky.social': {
    username: 'teleramafr',
    verified: true,
    evidence: 'https://www.telerama.fr/',
    lastPostedOn: '2026-12-15',
  },
  'france24.com': {
    username: 'france24',
    verified: true,
    evidence: 'https://f24.my/TKfr',
    lastPostedOn: '2026-12-18',
  },
  'leparisien.fr': {
    username: 'leparisien',
    verified: true,
    evidence: 'https://www.leparisien.fr/',
    lastPostedOn: '2026-12-18',
  },
  'huffingtonpost.fr': {
    username: 'lehuffpostfr',
    verified: true,
    evidence: 'https://www.huffingtonpost.fr/',
    lastPostedOn: '2026-12-17',
  },
  'monde-diplomatique.fr': {
    username: 'mondediplo',
    verified: true,
    evidence: 'https://www.monde-diplomatique.fr/',
    lastPostedOn: '2026-12-14',
  },
  'courrierinter.bsky.social': {
    username: 'courrierinter',
    verified: true,
    evidence: 'https://www.courrierinternational.com/',
    lastPostedOn: '2026-12-18',
  },
  'nouvelobs.com': {
    username: 'nouvelobs',
    verified: true,
    evidence: 'https://www.nouvelobs.com/',
    lastPostedOn: '2026-12-18',
  },
  'franceinter.fr': {
    username: 'france.inter',
    verified: true,
    evidence: 'https://www.franceinter.fr/',
    lastPostedOn: '2026-12-18',
  },
  'lepoint.fr': {
    username: 'lepointfr',
    verified: true,
    evidence: 'https://www.youtube.com/@LePoint/about',
    lastPostedOn: '2026-12-18',
  },

  'vert.eco': {
    username: 'vert_le_media',
    verified: true,
    evidence: 'https://vert.eco/',
    lastPostedOn: '2026-12-18',
  },
  'splann.org': {
    username: 'splannenquetes',
    verified: true,
    evidence: 'https://splann.org/',
    lastPostedOn: '2026-12-17',
  },
  'lemediatv.bsky.social': {
    username: 'lemediatv',
    verified: true,
    evidence: 'https://www.youtube.com/channel/UCT67YOMntJxfRnO_9bXDpvw/about',
    lastPostedOn: '2026-12-18',
  },
  'ladeferlante.bsky.social': {
    username: 'ladeferlanterevue',
    verified: true,
    evidence: 'https://linktr.ee/LaDeferlante',
    lastPostedOn: '2026-12-03',
  },
  'mob-media.info': {
    username: 'mob_democratie',
    verified: true,
    evidence: 'https://mob-media.info/',
    lastPostedOn: '2026-12-16',
  },
  'journalfakir.bsky.social': {
    username: 'journalfakir',
    verified: true,
    evidence: 'https://fakirpresse.info/',
    lastPostedOn: '2026-12-18',
  },

  'auposte.media': {
    username: 'au.poste',
    verified: false,
    note: 'theirs, but last post 2026-05-01 — dormant. Bare @auposte is empty; the live one is @au.poste',
  },
  'politis.fr': {
    username: 'politis_fr',
    verified: false,
    note: 'last post 2026-11-16 after a burst — paused rather than abandoned; recheck',
  },
  'arretsurimages.net': {
    username: 'arretsurimages',
    verified: false,
    note: 'no corroboration from their own site, and nothing posted in December',
  },

  'sudouest.fr': {
    username: 'journalsudouest',
    verified: false,
    note: 'TikTok-verified, 4340 videos, bio links sudouest.fr — but their site is behind bot protection, so no own-site link could be read',
  },
  'disclose.ngo': {
    username: 'disclose.ngo',
    verified: false,
    note: 'bio links soutenir.disclose.ngo; nothing on their own site, YouTube or Bluesky links it. Newly launched, posting steadily',
  },
  'npr.org': {
    username: 'npr',
    verified: true,
    evidence: 'https://www.tiktok.com/@npr',
    confirmedOn: '2026-12-30',
  },
  'nytimes.com': {
    username: 'nytimes',
    verified: true,
    evidence: 'https://www.tiktok.com/@nytimes',
    confirmedOn: '2026-12-30',
  },
  'wired.com': {
    username: 'wired',
    verified: true,
    evidence: 'https://www.wired.com/',
    confirmedOn: '2027-01-01',
  },
  'reporterre.net': {
    username: 'reporterre_media',
    verified: true,
    confirmedOn: '2026-12-30',
    evidence: 'https://www.tiktok.com/@reporterre_media',
    note: 'the maintainer confirmed the handle; their own site still lists no TikTok, so the evidence is the profile rather than a page of theirs declaring it',
  },
  'bonpote.com': {
    username: 'bonpoteofficiel',
    verified: false,
    note: 'bio carries "Bonpote.com" as plain text; handle matches their site-linked Facebook and YouTube',
  },
  'blast-info.fr': {
    username: 'blast_officiel',
    verified: false,
    note: 'bio links blast-info.fr/devenir-societaire — strongest of the uncorroborated rows',
  },
  'streetpress.bsky.social': {
    username: 'streetpress_',
    verified: false,
    note: 'recorded in Wikidata (P7085); their own site lists no TikTok',
  },
  'histoires-crepues.bsky.social': {
    username: 'histoires_crepues',
    verified: false,
    note: 'recorded in Wikidata (P7085); their own site lists no TikTok',
  },
  'basta.media': {
    username: 'basta_media',
    verified: false,
    note: "bio is Basta!'s own tagline; their site lists no TikTok",
  },
  'rue89strasbourg.com': {
    username: 'rue89strasbourg',
    verified: false,
    note: 'active but thin — roughly two posts a month on 1098 followers',
  },
  'alternatives-economiques.fr': {
    username: 'alter_eco',
    verified: true,
    evidence: 'https://www.alternatives-economiques.fr/',
    confirmedOn: '2027-01-01',
  },

  'marsactu.fr': {
    username: 'marsactu',
    verified: false,
    note: '0 videos, and their own link page lists every other network but deliberately omits TikTok',
  },
  'rue89lyon.fr': {
    username: 'rue89lyon',
    verified: false,
    note: '1 video, 20 followers, empty bio',
  },
  'mediacites.fr': {
    username: 'mediacites',
    verified: false,
    note: 'bio copied from their Bluesky, no link back from their site',
  },

  'lecanardenchaine.fr': { username: null, verified: false, note: 'no TikTok; their footer lists none' },
  'la-croix.com': { username: null, verified: false, note: 'no TikTok; their own linktree omits it. @lacroix and @la.croix are empty squats' },
  'charliehebdo.fr': { username: null, verified: false, note: 'no TikTok; @charliehebdo is an empty squat' },
  'larevuedesmedias.ina.fr': { username: null, verified: false, note: 'no TikTok; no plausible handle exists' },
  'lesjours.fr': { username: null, verified: false, note: 'no TikTok; @lesjours is an unrelated personal account' },
  'cafepedagogique.bsky.social': { username: null, verified: false, note: 'no TikTok' },
  'rue89bordeaux.bsky.social': { username: null, verified: false, note: 'no TikTok' },
  'lesnnews.bsky.social': { username: null, verified: false, note: 'no TikTok under either name (Les Nouvelles News)' },
  'labreche.bsky.social': {
    username: null,
    verified: false,
    note: 'no TikTok. NEVER use @labreche: it is a private individual, not the journal',
  },
  'factuel.afp.com': { username: null, verified: false, note: "AFP's fact-checking desk; no account of its own" },
  'pixelsfr.bsky.social': { username: null, verified: false, note: "Le Monde's tech desk; no account of its own" },
};

export function mentionFor(
  handle: string,
  accounts: Record<string, TikTokAccount> = TIKTOK_ACCOUNTS,
  asOf: Date = new Date(),
): string | null {
  const account = accounts[handle];
  if (!account?.verified || !account.username) {
    return null;
  }

  const recency = account.lastPostedOn ?? account.confirmedOn;
  if (recency === undefined) {
    return null;
  }

  const daysSince = (asOf.getTime() - Date.parse(`${recency}T12:00:00Z`)) / MS_PER_DAY;
  if (daysSince > MAX_DAYS_SINCE_LAST_POST) {
    return null;
  }

  return `@${account.username}`;
}
