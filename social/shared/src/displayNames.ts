// Vetting matches accounts on these, so an entry here changes which accounts it accepts.
const MATCHED_NAMES: Record<string, string> = {
  'lemonde.fr':          'Le Monde',
  'mediapart.fr':        'Mediapart',
  'franceculture.fr':    'France Culture',
  'liberation.fr':       'Libération',
  'lefigaro.fr':         'Le Figaro',
  'lequipe.fr':          'L’Équipe',
  'arretsurimages.net':  'Arrêt sur images',
  'francetvinfo.fr':     'France Info',
  'lesechos.fr':         'Les Echos',
  'la-croix.com':        'La Croix',
  'huffingtonpost.fr':   'Le HuffPost',
  'nouvelobs.com':       'Le Nouvel Obs',
  'bfmtv.com':           'BFMTV',
  'integrale.fr':        'L’Intégrale',
  'artefr.bsky.social':            'ARTE',
  'telerama.bsky.social':          'Télérama',
  'courrierinter.bsky.social':     'Courrier international',
  'pixelsfr.bsky.social':          'Pixels',
  'streetpress.bsky.social':       'StreetPress',
  'histoires-crepues.bsky.social': 'Histoires crépues',
  'cafepedagogique.bsky.social':   'Le Café pédagogique',
  'lemediatv.bsky.social':         'Le Média',
  'ladeferlante.bsky.social':      'La Déferlante',
  'labreche.bsky.social':          'La Brèche',
  'lesnnews.bsky.social':          'Les Nouvelles News',
  'journalfakir.bsky.social':      'Fakir',
  'rue89bordeaux.bsky.social':     'Rue89 Bordeaux',

  'nytimes.com':          'The New York Times',
  'washingtonpost.com':   'The Washington Post',
  'wsj.com':              'The Wall Street Journal',
  'npr.org':              'NPR',
  'cnn.com':              'CNN',
  'nbcnews.com':          'NBC News',
  'bloomberg.com':        'Bloomberg',
  'cnbc.com':             'CNBC',
  'usatoday.com':         'USA Today',
  'politico.com':         'Politico',
  'axios.com':            'Axios',
  'thehill.com':          'The Hill',
  'newsweek.com':         'Newsweek',
  'propublica.org':       'ProPublica',
  'theatlantic.com':      'The Atlantic',
  'newyorker.com':        'The New Yorker',
  'wired.com':            'WIRED',
  'vox.com':              'Vox',
  'motherjones.com':      'Mother Jones',
  'theintercept.com':     'The Intercept',
  'democracynow.org':     'Democracy Now!',
  'slate.com':            'Slate',
  '19thnews.org':         'The 19th',
  'latimes.com':          'Los Angeles Times',
  'sfchronicle.com':      'San Francisco Chronicle',
  'bostonglobe.com':      'The Boston Globe',
  'startribune.com':      'Star Tribune',
  'texastribune.org':     'The Texas Tribune',
  'houstonchronicle.com': 'Houston Chronicle',
  'miamiherald.com':      'Miami Herald',
  'seattletimes.com':     'The Seattle Times',
};

// Names written for readers only.
const WRITTEN_NAMES: Record<string, string> = {
  '20minutes.bsky.social':          '20 Minutes',
  'afp.com':                        'Agence France-Presse',
  'factuel.afp.com':                'AFP Factuel',
  'afrique.lemonde.fr':             'Le Monde Afrique',
  'challengesfr.bsky.social':       'Challenges',
  'charliehebdo.fr':                'Charlie Hebdo',
  'contexte.com':                   'Contexte',
  'france24.com':                   'FRANCE 24',
  'france3npdc.bsky.social':        'France 3 Nord Pas-de-Calais',
  'franceinfo.fr':                  'franceinfo',
  'franceinter.fr':                 'France Inter',
  'humanite.fr':                    'L’Humanité',
  'larevuedesmedias.ina.fr':        'La Revue des médias',
  'lavoixdunord.fr':                'La Voix du Nord',
  'lecanardenchaine.fr':            'Le Canard enchaîné',
  'leparisien.fr':                  'Le Parisien',
  'lepoint.fr':                     'Le Point',
  'lesechosfr.bsky.social':         'Les Echos',
  'lexpress.fr':                    'L’Express',
  'lvslmedia.bsky.social':          'L’Intégrale',
  'monde-diplomatique.fr':          'Le Monde diplomatique',
  'numerama.com':                   'Numerama',
  'ouest-france.fr':                'Ouest-France',
  'radiofrance.fr':                 'Radio France',
  'rfi.fr':                         'RFI',
  'sudouest.fr':                    'Sud Ouest',
  'usbeketrica.bsky.social':        'Usbek & Rica',
  'viastella.bsky.social':          'France 3 Corse ViaStella',
  'alternatives-economiques.fr':    'Alternatives économiques',
  'arrierecourlyon.bsky.social':    'L’Arrière-Cour',
  'auposte.media':                  'Au Poste',
  'basta.media':                    'Basta!',
  'blast-info.fr':                  'Blast le souffle de l’info',
  'bonpote.com':                    'Bon Pote',
  'climaxfanzine.bsky.social':      'Climax',
  'disclose.ngo':                   'Disclose',
  'fracasmedia.bsky.social':        'Fracas',
  'infogm.bsky.social':             'Inf’OGM',
  'ismee-lencre2mers.bsky.social':  'Ismée',
  'lecrimedia.bsky.social':         'Le Cri',
  'lesjours.fr':                    'Les Jours',
  'lessurligneurs.bsky.social':     'Les Surligneurs',
  'lezephyrmag.bsky.social':        'Le Zéphyr',
  'madeinperpignan.com':            'Made in Perpignan',
  'marsactu.fr':                    'Marsactu',
  'mediacites.fr':                  'Mediacités',
  'mob-media.info':                 'MOB',
  'narvalmedia.bsky.social':        'Narval',
  'onestpret.bsky.social':          'On Est Prêt',
  'politis.fr':                     'Politis',
  'radioparleur.bsky.social':       'Radio Parleur',
  'rembobine.info':                 'Rembobine',
  'reporterre.net':                 'Reporterre',
  'rue89lyon.fr':                   'Rue89 Lyon',
  'rue89strasbourg.com':            'Rue89 Strasbourg',
  'socialter.bsky.social':          'Socialter',
  'socialter.fr':                   'Socialter',
  'splann.org':                     'Splann !',
  'unboutdesmedias.bsky.social':    'Un Bout Des Médias',
  'vert.eco':                       'Vert',
  'vivantlemedia.bsky.social':      'Vivant le média',
  'voxeurop.bsky.social':           'Voxeurop',
};

// The name this module holds for a handle, or undefined when it holds none.
// handleToDisplayName always answers; this says whether the answer was known
// or derived from the handle.
export function knownDisplayName(handle: string): string | undefined {
  return MATCHED_NAMES[handle] ?? WRITTEN_NAMES[handle];
}

const LENT_SUFFIXES = ['.bsky.social'];

function nameFromHandle(handle: string): string {
  const lent = LENT_SUFFIXES.find((suffix) => handle.toLowerCase().endsWith(suffix));

  return lent ? handle.slice(0, -lent.length) : handle.replace(/\.[a-z]+$/i, '');
}

export function handleToDisplayName(handle: string): string {
  return knownDisplayName(handle) ?? nameFromHandle(handle);
}

/** The name account vetting compares with what a page or profile spells. */
export function handleToMatchingName(handle: string): string {
  return MATCHED_NAMES[handle] ?? nameFromHandle(handle);
}
