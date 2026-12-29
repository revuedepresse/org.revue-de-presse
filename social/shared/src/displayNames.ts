const DISPLAY_NAMES: Record<string, string> = {
  'lemonde.fr':          'Le Monde',
  'mediapart.fr':        'Mediapart',
  'franceculture.fr':    'France Culture',
  'liberation.fr':       'Libération',
  'lefigaro.fr':         'Le Figaro',
  'lequipe.fr':          'L’Équipe',
  'arretsurimages.net':  'Arrêt sur images',
  'francetvinfo.fr':     'France Info',
  'lesechos.fr':         'Les Échos',
  'la-croix.com':        'La Croix',
  'huffingtonpost.fr':   'Le HuffPost',
  'nouvelobs.com':       'Le Nouvel Obs',
  'bfmtv.com':           'BFMTV',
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

// The name this module holds for a handle, or undefined when it holds none.
// handleToDisplayName always answers; this says whether the answer was known
// or derived from the handle.
export function knownDisplayName(handle: string): string | undefined {
  return DISPLAY_NAMES[handle];
}

const LENT_SUFFIXES = ['.bsky.social'];

export function handleToDisplayName(handle: string): string {
  const known = DISPLAY_NAMES[handle];
  if (known !== undefined) {
    return known;
  }

  const lent = LENT_SUFFIXES.find((suffix) => handle.toLowerCase().endsWith(suffix));

  return lent ? handle.slice(0, -lent.length) : handle.replace(/\.[a-z]+$/i, '');
}
