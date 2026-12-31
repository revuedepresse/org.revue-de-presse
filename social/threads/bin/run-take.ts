#!/usr/bin/env tsx
/**
 * Walk the App Review take from end to end, typing each command on camera and
 * standing aside at the two points a person has to act: granting consent in
 * the browser, and showing the profile.
 *
 *   bin/run-take.ts --video-url https://…/media/<token>
 *   bin/run-take.ts --video-url … --seed 42     repeat an earlier take's rhythm
 *   bin/run-take.ts --video-url … --no-record  start and stop the recorder yourself
 *
 * It also times each stage from the moment recording starts, and prints the
 * ranges `make cut` needs, so nobody has to watch a clock while presenting.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

import {
  beatMs,
  between,
  fragments,
  keystrokes,
  cleanPastedAnswer,
  formatStamp,
  reachForClipboardMs,
  seeded,
  type Random,
} from '../src/studio/pacing.ts';
import { runWith } from '../src/studio/runCommand.ts';

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

const rl = createInterface({ input: process.stdin, output: process.stdout });

function argValue(name: string): string | undefined {
  const at = process.argv.indexOf(name);

  return at >= 0 ? process.argv[at + 1] : undefined;
}

function stamp(seconds: number): string {
  return formatStamp(seconds);
}

async function typeOut(random: Random, command: string): Promise<void> {
  process.stdout.write('$ ');

  for (const fragment of fragments(command)) {
    if (fragment.pasted) {
      // A pasted value lands whole, after the pause it takes to fetch it.
      await sleep(reachForClipboardMs(random));
      process.stdout.write(fragment.text);
      continue;
    }

    for (const stroke of keystrokes(random, fragment.text)) {
      await sleep(stroke.delay);
      process.stdout.write(stroke.char);
    }
  }

  await sleep(between(random, 320, 900));
  process.stdout.write('\n');
}

/** Runs the command while it stays visible on screen, and keeps its output. */
function run(command: string): Promise<{ code: number; output: string }> {
  return new Promise((done) => {
    const child = spawn(command, { shell: true, stdio: ['inherit', 'pipe', 'pipe'] });
    let output = '';

    for (const stream of [child.stdout, child.stderr]) {
      stream?.on('data', (chunk: Buffer) => {
        output += chunk.toString();
        process.stdout.write(chunk);
      });
    }

    child.on('close', (code) => done({ code: code ?? 1, output }));
  });
}

const HERE = resolve(fileURLToPath(import.meta.url), '..', '..');
const OUT_DIR = resolve(HERE, 'out', 'review');
const RAW = resolve(OUT_DIR, 'full.mov');
const SETTLE_MS = 1200;
/** Measured: frames start about a quarter second after the process does. */
const FIRST_FRAME_LAG_MS = 250;

/**
 * Starts the capture and reports when its first frame landed.
 *
 * screencapture holds its output until it is stopped, so the file stays empty
 * for the whole take and its size says nothing about whether frames are
 * landing. A refused permission does make the process exit at once, so the
 * test that works is that it is still alive after a moment to settle.
 */
let stopRecorder: (() => Promise<void>) | undefined;

/** Every way out of a take runs through here: a stray recorder keeps filming. */
async function stopRecording(): Promise<void> {
  const stop = stopRecorder;
  stopRecorder = undefined;

  if (stop !== undefined) {
    await stop().catch(() => undefined);
  }
}

async function startRecorder(): Promise<{ firstFrameAt: number; stop: () => Promise<void> }> {
  mkdirSync(OUT_DIR, { recursive: true });

  if (existsSync(RAW)) {
    unlinkSync(RAW);
  }

  const spawnedAt = Date.now();
  const child = spawn('screencapture', ['-C', '-v', RAW], { stdio: ['ignore', 'ignore', 'inherit'] });

  await sleep(SETTLE_MS);

  if (child.exitCode !== null) {
    throw new Error('screencapture stopped before recording. Grant screen recording to this terminal.');
  }

  return {
    firstFrameAt: spawnedAt + FIRST_FRAME_LAG_MS,
    stop: async () => {
      child.kill('SIGINT');
      await new Promise((done) => child.on('close', done));
      await sleep(600);

      if (!existsSync(RAW) || statSync(RAW).size === 0) {
        throw new Error(`the capture at ${RAW} is empty — the take was not recorded.`);
      }
    },
  };
}

async function typeAndRun(random: Random, command: string): Promise<string> {
  await typeOut(random, command);
  await sleep(beatMs(random));
  const { output } = await run(command);

  return output;
}

/** Hands the take over. Nothing is typed for the person; they act, then return. */
async function handOver(prompt: string): Promise<string> {
  process.stdout.write('\n');

  // Closed stdin means nobody is there to hand the take to, which is a
  // stopping condition and not the stack trace readline would otherwise give.
  const answer = await rl.question(`  >> your turn — ${prompt}\n  >> `).catch(() => '');
  process.stdout.write('\n');

  return cleanPastedAnswer(answer);
}

async function main(): Promise<number> {
  // make passes an empty --video-url when VIDEO_URL is unset; an empty value
  // is a missing one, not a reason to sit waiting on stdin.
  const videoUrl = argValue('--video-url')?.trim();

  if (videoUrl === undefined || videoUrl === '') {
    process.stderr.write('give --video-url: mint one with threads:media:offer first\n');

    return 64;
  }

  const seedArg = argValue('--seed');
  const random = seeded(seedArg === undefined ? Date.now() % 100000 : Number(seedArg));

  const driveRecorder = !process.argv.includes('--no-record');
  let startedAt = Date.now();

  if (driveRecorder) {
    process.stdout.write('Starting the recording…\n');
    const recorder = await startRecorder();
    stopRecorder = recorder.stop;
    startedAt = recorder.firstFrameAt;

    // Whatever preceded the take is not part of it, and a previous attempt's
    // scrollback carries its own callback URL. 3J drops the scrollback, not
    // just the screen, so scrolling up during the take reveals nothing.
    process.stdout.write('\u001b[3J\u001b[2J\u001b[H');
  } else {
    await rl.question('Start the screen recording, then press return.\n> ').catch(() => '');
    startedAt = Date.now();
  }
  const since = (): number => (Date.now() - startedAt) / 1000;
  const marks: Record<string, [number, number]> = {};

  const authFrom = since();
  await typeAndRun(random, 'make bootstrap-url');

  const callback = await handOver(
    'open the URL above, grant the three permissions, then paste the address you land on:',
  );

  if (callback === '') {
    process.stderr.write('nothing pasted — the take cannot continue without the callback.\n');

    return 65;
  }

  if (!/[?&]code=/.test(callback) || !/[?&]state=/.test(callback)) {
    process.stderr.write(
      `that does not look like the callback URL — it carries no code and state:\n  ${callback.slice(0, 120)}\n` +
        'Press "Copy the callback link" on the page you landed on, then paste that.\n',
    );

    return 65;
  }

  await typeOut(random, 'make bootstrap-complete CALLBACK="…"');
  await runWith('pnpm', ['--silent', 'bootstrap', '--', '--complete', callback]);
  marks.authorization = [authFrom, since()];

  const basicFrom = since();
  const calls = await typeAndRun(
    random,
    `make test-calls VIDEO_URL=${JSON.stringify(videoUrl)} KEEP=1`,
  );

  // The profile read is the first thing it prints; publishing follows it.
  const basicEnds = basicFrom + (since() - basicFrom) * 0.25;
  marks.threads_basic = [basicFrom, basicEnds];
  marks.threads_content_publish = [basicEnds, since()];

  const postId = calls.match(/published\s+(\d{5,})/)?.[1];

  if (postId === undefined) {
    process.stderr.write('\nno post id in the output — stopping before the delete.\n');

    return 1;
  }

  await handOver('show the post on the profile, then press return:');

  const deleteFrom = since();
  await typeAndRun(random, `make delete-post POST_ID=${postId}`);
  await handOver('reload the profile to show it gone, then press return:');
  marks.threads_delete = [deleteFrom, since()];

  const [authStart, authEnd] = marks.authorization;

  if (!driveRecorder) {
    process.stdout.write('\nTake finished. Stop the recording.\n\n');
  } else {
    process.stdout.write('\nTake finished. Stopping the recording…\n');
    await stopRecording();
    process.stdout.write('Transcoding…\n');
    await run(`${JSON.stringify(resolve(HERE, 'bin', 'record-clip.sh'))} full --from ${JSON.stringify(RAW)}`);
    process.stdout.write('\n');
  }

  process.stdout.write('Cut the three clips with:\n\n');

  for (const name of ['threads_basic', 'threads_content_publish', 'threads_delete']) {
    const [from, to] = marks[name];
    process.stdout.write(
      `  make cut NAME=${name} FROM=out/review/full.mp4 ` +
        `AUTH=${stamp(authStart)}-${stamp(authEnd)} USE=${stamp(from)}-${stamp(to)}\n`,
    );
  }

  process.stdout.write(
    !driveRecorder
      ? '\nThe ranges start from the return you pressed, so trim or pad by a\nsecond or two once you have watched the capture back.\n'
      : '\nThe ranges are measured from the first recorded frame. Watch the\ncapture back before cutting, and nudge them if a stage reads tight.\n',
  );

  return 0;
}

// ctrl-c is the likeliest way a take ends early, and the one most apt to
// leave a recorder filming an unattended screen.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void stopRecording().finally(() => {
      rl.close();
      process.exit(130);
    });
  });
}

main().then(
  async (code) => {
    await stopRecording();
    rl.close();
    process.exit(code);
  },
  async (error: unknown) => {
    await stopRecording();
    rl.close();
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  },
);
