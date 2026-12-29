// Make the blurred stand-in each picture arrives over.
//
// A card reserves a box for a picture it has not got yet, and that box is
// blank until the picture lands. This fills it with a few hundred bytes of
// the picture itself, blurred, carried inline in the payload so it costs no
// request of its own.
//
//   pnpm exec tsx scripts/blur-post-media.ts --from <directory> [--write]
//
// The pictures are read from the mirrored copies rather than fetched again,
// so this runs after the mirror and covers whatever the mirror has kept.
// A picture already given a stand-in is left alone, which makes a second
// run a resumption.
//
// Every stand-in is measured against the picture it stands for and kept
// only if it is close enough: see BLUR_FLOOR. One that strays is encoded
// again, larger, and dropped if it still strays, because a box in the wrong
// colour reads as the page changing its mind when the picture arrives.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blurDataUri, meanChannelError, withinFloor } from '../utils/picture-blur';
import { keptAt, type PostMedia } from '../utils/post-media';

const HERE = dirname(fileURLToPath(import.meta.url));
const AT = join(HERE, '../server/assets/revue-de-l-annee/topic-map-publications.json');

// Measured over mirrored pictures: sixteen pixels wide at quality 60 strays
// 5.93 per channel on average and 9.34 at worst, which is the best fidelity
// per byte of the sizes tried. The second is the retry for a picture the
// first cannot hold.
const ENCODINGS = [
  { width: 16, quality: 60 },
  { width: 24, quality: 70 },
];

// Both readings are compared at one size, blurred, which is how a reader
// sees the stand-in: behind a picture that has not arrived.
const SEEN = 64;

type Post = { media?: PostMedia[] };

const rawRgb = (file: string, work: string): Uint8Array => {
  const out = join(work, 'seen.rgb');

  execFileSync(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-i', file,
      '-vf', `scale=${SEEN}:${SEEN},gblur=sigma=3`,
      '-f', 'rawvideo', '-pix_fmt', 'rgb24', out],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

  return new Uint8Array(readFileSync(out));
};

const standIn = (picture: string, work: string): string | undefined => {
  const seen = rawRgb(picture, work);

  for (const { width, quality } of ENCODINGS) {
    const small = join(work, 'small.webp');

    execFileSync(
      'cwebp',
      ['-quiet', '-resize', String(width), '0', '-q', String(quality), picture, '-o', small],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );

    if (withinFloor(meanChannelError(seen, rawRgb(small, work)))) {
      return blurDataUri(new Uint8Array(readFileSync(small)));
    }
  }

  return undefined;
};

const run = (): void => {
  const write = process.argv.includes('--write');
  const fromAt = process.argv.indexOf('--from');
  const from = fromAt === -1 ? process.env.ILLUSTRATIONS_TARGET : process.argv[fromAt + 1];

  if (from === undefined || from === '') {
    console.error('say where the pictures are kept: --from <directory>, or ILLUSTRATIONS_TARGET');
    process.exit(1);
  }

  const held = JSON.parse(readFileSync(AT, 'utf8')) as { posts: Post[] };
  const work = mkdtempSync(join(tmpdir(), 'blur-'));
  let made = 0;
  let already = 0;
  let absent = 0;
  let strayed = 0;

  try {
    for (const post of held.posts) {
      for (const picture of post.media ?? []) {
        if (picture.blur !== undefined) {
          already += 1;
          continue;
        }

        const at = keptAt(picture.thumb);

        if (at === undefined) continue;

        const kept = join(from, at);

        if (!existsSync(kept)) {
          absent += 1;
          continue;
        }

        const blur = standIn(kept, work);

        if (blur === undefined) {
          strayed += 1;
          continue;
        }

        picture.blur = blur;
        made += 1;

        if (made % 250 === 0) process.stdout.write(`\r${made} made, ${absent} not yet mirrored`);
      }
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }

  if (write) writeFileSync(AT, JSON.stringify(held));

  console.log(
    `\n${made} stand-in(s) made, ${already} already had one, `
      + `${absent} not yet mirrored, ${strayed} too far from the picture to keep`,
  );
};

run();
