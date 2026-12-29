// Where the mock upstream serves its pictures. Named here rather than
// imported, because the fixtures are read by the mock itself.
const PICTURES_FROM = `http://localhost:${Number(process.env.E2E_UPSTREAM_PORT ?? 4000)}`;

// /api/highlights mock payloads. Shape matches both apps' proxy output:
// { aggregates: [], statuses: Status[], version: 'v6.x.x' }.

/** What a post was captured with, as the API serves it. */
export type Picture = {
  thumb: string;
  full: string;
  alt: string;
  kind: 'picture' | 'link';
  width?: number;
  height?: number;
};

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
  illustrations?: Picture[];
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
  };
  status.status = { ...status };
  return status;
}

function hashDate(ymd: string): number {
  let h = 0;
  for (let i = 0; i < ymd.length; i++) h = (h * 31 + ymd.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export const fixtures: Record<string, HighlightsResponse> = {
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
      // The first curated post carries one, so a day under test draws a
      // picture rather than only describing one. The address is the site's
      // own asset: a browser really loads it, which a placeholder would not.
      if (i === 0) {
        // A face the browser can really fetch. The others keep an address
        // that does not resolve, which is how the initial letter is covered
        // in one test and left standing in the rest.
        s.avatar_url = `${PICTURES_FROM}/pictures/capture.png`;
        s.illustrations = [
          {
            thumb: `${PICTURES_FROM}/pictures/capture.png`,
            full: `${PICTURES_FROM}/pictures/capture.png`,
            alt: 'Une illustration de la publication',
            kind: 'picture',
            width: 192,
            height: 192,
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
