import { UPSTREAM_URL } from '../support/upstreamAddress';

// /api/highlights mock payloads. Shape matches both apps' proxy output:
// { aggregates: [], statuses: Status[], version: 'v6.x.x' }.

export type Status = {
  screen_name: string;
  publication_id: string;
  url: string;
  avatar_url: string | null;
  text: string;
  reposts: number;
  likes: number;
  replies: number;
  date: string;
  link_url?: string;
  link_title?: string;
  illustrations?: {
    thumb: string;
    full: string;
    alt: string;
    kind: 'picture' | 'link';
    width?: number;
    height?: number;
    sketch?: string;
  }[];
  status?: unknown;
};

export type HighlightsResponse = {
  aggregates: never[];
  statuses: Status[];
  version: string;
};

const VERSION = 'v6.0.0';

function makeStatus(seed: number, i: number, ymd: string): Status {
  const handles = [
    'franceculture.fr',
    'lemonde.fr',
    'mediapart.fr',
    'liberation.fr',
    'lefigaro.fr',
    'lequipe.fr',
    'arretsurimages.net',
  ];
// The shapes real posts come in, not just filler. Two in five quote someone
// between guillemets and nearly one in two carries an emoji, so a fixture
// made only of plain sentences exercised neither criterion 9.4 nor 13.6 and
// let both regress unnoticed.
//
// The first line stays exactly what it was, and every line stays under the 40
// characters leadSentence needs: a post long enough to read as a headline
// would feed the page title and the meta description, which other tests pin.
// Three shapes, not four: the home page shows three posts, so a fourth would
// never be rendered there and the thing it exercises would go unchecked. The
// plain sentence is still the first line of each of them.
const SHAPES: ((ymd: string, n: number) => string)[] = [
  (ymd, n) => `Synthetic post ${n} for ${ymd}.\n« une citation assez longue ».`,
  (ymd, n) => `Synthetic post ${n} for ${ymd}.\n\u27a1 https://example.org/enquete`,
  (ymd, n) => `Synthetic post ${n} for ${ymd}.\n\u{1f5a4}`,
];

// The code of a real picture's sketch: a ground, then twenty ellipses.
const SKETCH = [
  '1743',
  'ix7g1fff7w4qz000s7egk610os482e78zt8b4600',
  'gvb4jfffa4g1ja7519k6l421l435v3007c51u111',
  '6x5c20110w182cdda6332db9ch27ya75tji1f864',
  'bp15y321e3i29510on25gf99f81ax400h551f753',
].join('');

// Pictures in the proportions the store actually holds them: of 40 posts
// read from it, 14 showed their own, 25 showed the one a link previews and
// one showed none. A post's own states its proportions and the card
// reserves exactly that room; a link's states none and the card reserves a
// box of its own. A fixture carrying only one of those, or none, would let
// the page's measured stability pass without ever testing either.
const SHOWN: ((handle: string) => Status['illustrations'])[] = [
  (handle) => [
    {
      thumb: `${UPSTREAM_URL}/pictures/own-${handle}.jpg`,
      full: `${UPSTREAM_URL}/pictures/own-full-${handle}.jpg`,
      alt: 'une photographie',
      kind: 'picture',
      width: 1000,
      height: 666,
      sketch: SKETCH,
    },
  ],
  (handle) => [
    {
      thumb: `${UPSTREAM_URL}/pictures/link-${handle}.jpg`,
      full: `${UPSTREAM_URL}/pictures/link-${handle}.jpg`,
      alt: '',
      kind: 'link',
    },
  ],
  () => undefined,
];

  const handle = handles[(seed + i) % handles.length];
  const status: Status = {
    screen_name: handle,
    publication_id: `synth-${ymd}-${i}`,
    url: `https://bsky.app/profile/${handle}/post/${ymd}-${i}`,
    avatar_url: `https://cdn.example/${handle}.jpg`,
    text: SHAPES[i % SHAPES.length](ymd, i + 1),
    reposts: 50 + ((seed + i) % 200),
    likes: 100 + ((seed * 3 + i) % 500),
    replies: 10 + ((seed + i * 2) % 80),
    date: `${ymd}T08:00:00Z`,
    illustrations: SHOWN[i % SHOWN.length](handle),
  };
  status.status = { ...status };
  return status;
}

function hashDate(ymd: string): number {
  let h = 0;
  for (let i = 0; i < ymd.length; i++) h = (h * 31 + ymd.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** A day whose posts carry addresses and markup no publisher should send. */
export const HOSTILE_DAY = '2026-03-10';

const hostileDay = (): HighlightsResponse => {
  const make = (i: number, overrides: Partial<Status>): Status => {
    const status: Status = {
      screen_name: 'lemonde.fr',
      publication_id: `hostile-${i}`,
      url: `https://bsky.app/profile/lemonde.fr/post/hostile-${i}`,
      avatar_url: 'https://cdn.example/lemonde.fr.jpg',
      text: `Hostile post ${i}.`,
      reposts: 100 - i,
      likes: 10,
      replies: 1,
      date: `${HOSTILE_DAY}T08:00:00Z`,
      ...overrides,
    };
    status.status = { ...status };
    return status;
  };

  return {
    aggregates: [],
    statuses: [
      make(1, {
        url: 'javascript:alert(1)',
        link_url: 'javascript:alert(2)',
        link_title: 'An article that is a script',
      }),
      make(2, {
        text: 'Read https://lemonde.fr@evil.example/article now.',
        link_url: 'https://www.lemonde.fr/article',
        link_title: 'An article that is an article',
      }),
      make(3, { text: '<img src=x onerror=alert(3)> [press](javascript:alert(4))' }),
    ],
    version: VERSION,
  };
};

export const fixtures: Record<string, HighlightsResponse> = {
  [HOSTILE_DAY]: hostileDay(),
  '2026-05-01': (() => {
    const make = (handle: string, name: string, i: number): Status => {
      const s: Status = {
        screen_name: handle,
        publication_id: `curated-2026-05-01-${i}`,
        url: `https://bsky.app/profile/${handle}/post/curated-${i}`,
        avatar_url: `https://cdn.example/${handle}.jpg`,
        text: `${name} curated post for 2026-05-01.`,
        reposts: 100 + i * 10,
        likes: 300 + i * 50,
        replies: 40 + i * 5,
        date: '2026-05-01T08:00:00Z',
      };
      // The first curated post carries a face and a picture the mock really
      // serves, so one day under test draws both rather than describing
      // them. The rest keep an address that does not resolve, which is how
      // the fallback initial is covered in one test and left standing in
      // the others.
      if (i === 0) {
        s.avatar_url = `${UPSTREAM_URL}/pictures/own-face.jpg`;
        // The shapes SHOWN holds, written out: it is declared inside the
        // generated-day builder and is not in scope here.
        s.illustrations = [
          {
            thumb: `${UPSTREAM_URL}/pictures/own-${handle}.jpg`,
            full: `${UPSTREAM_URL}/pictures/own-full-${handle}.jpg`,
            alt: 'une photographie',
            kind: 'picture',
            width: 1000,
            height: 666,
          },
        ];
      }
      s.status = { ...s };
      return s;
    };
    return {
      aggregates: [],
      statuses: [
        make('franceculture.fr', 'France Culture', 0),
        make('lemonde.fr', 'Le Monde', 1),
        make('mediapart.fr', 'Mediapart', 2),
      ],
      version: VERSION,
    };
  })(),
};

export function getFixture(ymd: string): HighlightsResponse {
  if (fixtures[ymd]) return fixtures[ymd];
  const seed = hashDate(ymd);
  const count = 3 + (seed % 5);
  return {
    aggregates: [],
    statuses: Array.from({ length: count }, (_, i) => makeStatus(seed, i, ymd)),
    version: VERSION,
  };
}
