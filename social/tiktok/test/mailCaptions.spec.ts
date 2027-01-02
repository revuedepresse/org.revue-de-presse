import { describe, expect, it } from 'vitest';
import {
  appendFileSync,
  chmodSync,
  existsSync,
  rmSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execa } from 'execa';

const SCRIPT = new URL('../bin/mail-captions.sh', import.meta.url).pathname;

const RECIPIENT = 'captions@example.test';
const SENDER = 'publisher@example.test';

const FR = 'Top 10 des publications le vendredi 18 décembre 2026.\n';
const COOP = 'Top 10 des médias de Coop-médias.\n';

interface Bed {
  outDir: string;
  envFile: string;
  filterMap: string;
  sendmail: string;
  sent: string;
  env: Record<string, string>;
}

function bed(options: {
  captions?: Record<string, string>;
  others?: string[];
  recipient?: string | null;
  sender?: string | null;
  prefix?: string | null;
  filter?: string | null;
  sendmailExit?: number;
  videoBase?: string;
} = {}): Bed {
  const root = mkdtempSync(join(tmpdir(), 'mail-captions-'));
  const outDir = join(root, 'out');
  mkdirSync(outDir);

  for (const [name, body] of Object.entries(options.captions ?? {})) {
    writeFileSync(join(outDir, name), body, 'utf8');
  }
  for (const name of options.others ?? []) {
    writeFileSync(join(outDir, name), 'not a caption', 'utf8');
  }

  const lines: string[] = [];
  if (options.recipient !== null) {
    lines.push(`CAPTION_MAIL_RECIPIENT=${options.recipient ?? RECIPIENT}`);
  }
  if (options.sender !== null) {
    lines.push(`CAPTION_MAIL_SENDER=${options.sender ?? SENDER}`);
  }
  if (options.prefix !== null && options.prefix !== undefined) {
    lines.push(`CAPTION_MAIL_SUBJECT_PREFIX=${options.prefix}`);
  }
  if (options.videoBase !== undefined) {
    lines.push(`CAPTION_MAIL_VIDEO_BASE_URL=${options.videoBase}`);
  }
  const envFile = join(root, '.env.local');
  writeFileSync(envFile, `${lines.join('\n')}\n`, 'utf8');

  const filterMap = join(root, 'pgp-filter-map');
  if (options.filter !== null) {
    writeFileSync(
      filterMap,
      options.filter ??
        `/^To:.*${(options.recipient ?? RECIPIENT).replace(/\./g, '\\.')}/ FILTER encrypt:dummy\n`,
      'utf8',
    );
  }

  const sent = join(root, 'sent.eml');
  const sendmail = join(root, 'sendmail-stub');
  writeFileSync(
    sendmail,
    [
      '#!/bin/sh',
      `printf '%s\\n' "$@" > "${sent}.argv"`,
      `cat > "${sent}"`,
      `exit ${options.sendmailExit ?? 0}`,
      '',
    ].join('\n'),
    'utf8',
  );
  chmodSync(sendmail, 0o755);

  return {
    outDir,
    envFile,
    filterMap,
    sendmail,
    sent,
    env: {
      CAPTION_MAIL_OUT_DIR: outDir,
      CAPTION_MAIL_ENV_FILE: envFile,
      CAPTION_MAIL_FILTER_MAP: filterMap,
      CAPTION_MAIL_SENDMAIL: sendmail,
    },
  };
}

function run(at: Bed, args: string[], extraEnv: Record<string, string> = {}) {
  return execa(SCRIPT, args, { env: { ...at.env, ...extraEnv }, reject: false });
}

function bodyOf(message: string): string {
  const separator = message.indexOf('\n\n');
  return Buffer.from(message.slice(separator + 2), 'base64').toString('utf8');
}

function subjectOf(message: string): string {
  const header = message
    .split('\n')
    .find((line) => line.startsWith('Subject: '))!
    .slice('Subject: '.length);
  const encoded = /^=\?UTF-8\?B\?([A-Za-z0-9+/=]+)\?=$/.exec(header);

  return encoded ? Buffer.from(encoded[1], 'base64').toString('utf8') : header;
}

const BOTH_LISTS = {
  captions: {
    '2026-12-19.caption.txt': FR,
    '2026-12-19-coop-medias.caption.txt': COOP,
  },
};

describe('mail-captions.sh, selecting and composing', () => {
  it('names the video of each caption that has one, when an address is set', async () => {
    const at = bed({ ...BOTH_LISTS, others: ['2026-12-19-coop-medias.mp4'], videoBase: 'https://videos.example.org/k/' });
    const { stdout } = await run(at, ['--print', '2026-12-19']);

    expect(bodyOf(stdout)).toContain('https://videos.example.org/k/2026-12-19-coop-medias.mp4');
    expect(bodyOf(stdout)).not.toContain('2026-12-19.mp4');
  });

  it('prints one message covering every list the date produced', async () => {
    const at = bed(BOTH_LISTS);
    const { exitCode, stdout } = await run(at, ['--print', '2026-12-19']);

    expect(exitCode).toBe(0);
    expect(stdout).toMatch(new RegExp(`^To: ${RECIPIENT}$`, 'm'));
    expect(stdout).toMatch(new RegExp(`^From: ${SENDER}$`, 'm'));
    expect(subjectOf(stdout)).toBe('Légendes TikTok 2026-12-19');
    expect(stdout).toMatch(/^Content-Type: text\/plain; charset=utf-8$/m);

    const body = bodyOf(stdout);
    expect(body).toContain(FR.trimEnd());
    expect(body).toContain(COOP.trimEnd());
    expect(body.indexOf(FR.trimEnd())).toBeLessThan(body.indexOf(COOP.trimEnd()));
  });

  it('carries the caption bytes through untouched', async () => {
    const caption = 'Première ligne : @artefr · 🔗 revue-de-presse.org\n';
    const at = bed({ captions: { '2026-12-19.caption.txt': caption } });
    const { exitCode, stdout } = await run(at, ['--print', '2026-12-19']);

    expect(exitCode).toBe(0);
    expect(bodyOf(stdout)).toContain(caption.trimEnd());
  });

  it('heads each caption with the list and the day it covers', async () => {
    const at = bed(BOTH_LISTS);
    const { stdout } = await run(at, ['--print', '2026-12-19']);

    const body = bodyOf(stdout);
    expect(body).toMatch(/^fr — 2026-12-19$/m);
    expect(body).toMatch(/^coop-medias — 2026-12-19$/m);
    expect(body).toMatch(/^fr — 2026-12-19\n\n/m);
    expect(body).toMatch(/^coop-medias — 2026-12-19\n\n/m);
  });

  it('carries every edition the day produced, the US one included', async () => {
    const US = "The 10 most-shared posts from US news outlets on Bluesky.\n";
    const at = bed({
      captions: {
        '2026-12-19.caption.txt': FR,
        '2026-12-19-coop-medias.caption.txt': COOP,
        '2026-12-19-us.caption.txt': US,
      },
    });
    const { exitCode, stdout } = await run(at, ['--print', '2026-12-19']);

    expect(exitCode).toBe(0);

    const body = bodyOf(stdout);
    expect(body).toContain('us — 2026-12-19');
    expect(body).toContain(US.trimEnd());
    expect(body).toContain(FR.trimEnd());
    expect(body).toContain(COOP.trimEnd());
  });

  it('gathers a list whose own day is the one before, zones having parted', async () => {
    // The publisher names each list for its readers' day. Between midnight and
    // dawn in Paris, New York is still on the day before, so one run writes two
    // days' names and gathering a single day would mail only one of them.
    // These two zones are 25 hours apart, so their days always differ.
    const AHEAD = 'Pacific/Kiritimati';
    const BEHIND = 'Pacific/Niue';
    const yesterdayIn = (zone: string): string => {
      const f = new Intl.DateTimeFormat('en-CA', {
        timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      });
      const [y, m, d] = f.format(new Date()).split('-').map(Number);
      return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
    };
    const US = "The 10 most-shared posts from US news outlets on Bluesky.\n";
    const dayAhead = yesterdayIn(AHEAD);
    const dayBehind = yesterdayIn(BEHIND);
    expect(dayAhead).not.toBe(dayBehind);

    const at = bed({
      captions: {
        [`${dayAhead}.caption.txt`]: FR,
        [`${dayBehind}-us.caption.txt`]: US,
      },
    });
    const { exitCode, stdout } = await run(at, ['--print'], {
      CAPTION_MAIL_ZONES: `${AHEAD} ${BEHIND}`,
    });

    expect(exitCode).toBe(0);
    const body = bodyOf(stdout);
    expect(body).toContain(`fr — ${dayAhead}`);
    expect(body).toContain(`us — ${dayBehind}`);
  });

  it('names the day a caption belongs to, not merely the day it was mailed', async () => {
    const at = bed({ captions: { '2026-12-19-coop-medias.caption.txt': COOP } });
    const { stdout } = await run(at, ['--print', '2026-12-19']);

    expect(bodyOf(stdout)).toContain('coop-medias — 2026-12-19');
  });

  it('mails only captions, never the videos beside them', async () => {
    const at = bed({
      ...BOTH_LISTS,
      others: [
        '2026-12-19.mp4',
        '2026-12-19.webm',
        '2026-12-19-coop-medias.published.mp4',
      ],
    });
    const { exitCode, stdout } = await run(at, ['--print', '2026-12-19']);

    expect(exitCode).toBe(0);

    const body = bodyOf(stdout);
    expect(body).toContain(FR.trimEnd());
    expect(body).not.toContain('not a caption');
    expect(body).not.toContain('.mp4');
    expect(body).not.toContain('.webm');
  });

  it('defaults to yesterday in Paris when given no date', async () => {
    const yesterday = new Date(Date.now() - 86_400_000)
      .toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
    const at = bed({ captions: { [`${yesterday}.caption.txt`]: FR } });
    const { exitCode, stdout } = await run(at, ['--print']);

    expect(exitCode).toBe(0);
    expect(bodyOf(stdout)).toContain(FR.trimEnd());
    expect(subjectOf(stdout)).toBe(`Légendes TikTok ${yesterday}`);
  });

  it('refuses a date it cannot read as a date', async () => {
    const at = bed(BOTH_LISTS);
    const { exitCode, stderr } = await run(at, ['--print', '19-12-2026']);

    expect(exitCode).toBe(64);
    expect(stderr).toContain('YYYY-MM-DD');
  });

  it('refuses when the date produced no captions', async () => {
    const at = bed();
    const { exitCode, stdout } = await run(at, ['--print', '2026-12-19']);

    expect(exitCode).toBe(66);
    expect(stdout).toBe('');
  });

  it('refuses a caption file that holds nothing', async () => {
    const at = bed({ captions: { '2026-12-19.caption.txt': '   \n' } });
    const { exitCode, stdout } = await run(at, ['--print', '2026-12-19']);

    expect(exitCode).toBe(66);
    expect(stdout).toBe('');
  });

  it('treats an empty recipient as unconfigured', async () => {
    const at = bed({ ...BOTH_LISTS, recipient: '' });
    const { exitCode, stderr } = await run(at, ['--print', '2026-12-19']);

    expect(exitCode).toBe(65);
    expect(stderr).toContain('CAPTION_MAIL_RECIPIENT');
  });

  it('refuses when the env file has no recipient at all', async () => {
    const at = bed({ ...BOTH_LISTS, recipient: null });
    const { exitCode, stderr } = await run(at, ['--print', '2026-12-19']);

    expect(exitCode).toBe(65);
    expect(stderr).toContain('CAPTION_MAIL_RECIPIENT');
  });

  it('falls back to the recipient when no sender is configured', async () => {
    const at = bed({ ...BOTH_LISTS, sender: null });
    const { exitCode, stdout } = await run(at, ['--print', '2026-12-19']);

    expect(exitCode).toBe(0);
    expect(stdout).toMatch(new RegExp(`^From: ${RECIPIENT}$`, 'm'));
  });
});

describe('mail-captions.sh, sending a day once', () => {
  it('mails the captions the first time it is asked', async () => {
    const at = bed(BOTH_LISTS);

    const { exitCode, stdout } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(0);
    expect(stdout).toContain('mailed');
    expect(existsSync(at.sent)).toBe(true);
  });

  it('does not mail the same day twice', async () => {
    const at = bed(BOTH_LISTS);
    await run(at, ['2026-12-19']);
    rmSync(at.sent, { force: true });

    const { exitCode, stdout } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(0);
    expect(stdout).toContain('already mailed');
    expect(existsSync(at.sent)).toBe(false);
  });

  it('mails a day again when a person asks for it by name', async () => {
    const at = bed(BOTH_LISTS);
    await run(at, ['2026-12-19']);
    rmSync(at.sent, { force: true });

    const { exitCode } = await run(at, ['--again', '2026-12-19']);

    expect(exitCode).toBe(0);
    expect(existsSync(at.sent)).toBe(true);
  });

  it('leaves the day unmailed when the mail server refused it', async () => {
    const at = bed({ ...BOTH_LISTS, sendmailExit: 1 });

    const first = await run(at, ['2026-12-19']);
    expect(first.exitCode).toBe(68);

    const second = await run(at, ['2026-12-19']);
    expect(second.stdout).not.toContain('already mailed');
  });
});

describe('mail-captions.sh, refusing to send unencrypted', () => {
  it('sends when the server is configured to encrypt for the recipient', async () => {
    const at = bed(BOTH_LISTS);
    const { exitCode } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(0);
  });

  it('refuses when the filter map does not cover the recipient', async () => {
    const at = bed({
      ...BOTH_LISTS,
      filter: '/^To:.*someone-else@example\\.test/ FILTER encrypt:dummy\n',
    });
    const { exitCode, stderr } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(67);
    expect(stderr).toContain(RECIPIENT);
    expect(existsSync(at.sent)).toBe(false);
  });

  it('refuses when there is no filter map at all', async () => {
    const at = bed({ ...BOTH_LISTS, filter: null });
    const { exitCode } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(67);
    expect(existsSync(at.sent)).toBe(false);
  });

  it('refuses when the map names the recipient without filtering on it', async () => {
    const at = bed({
      ...BOTH_LISTS,
      filter: `# captions go to ${RECIPIENT}\n/^To:.*nobody@example\\.test/ FILTER encrypt:dummy\n`,
    });
    const { exitCode } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(67);
    expect(existsSync(at.sent)).toBe(false);
  });

  it('refuses when no filter map is configured at all', async () => {
    const at = bed(BOTH_LISTS);
    const { exitCode, stderr } = await run(
      { ...at, env: { ...at.env, CAPTION_MAIL_FILTER_MAP: '' } },
      ['2026-12-19'],
    );

    expect(exitCode).toBe(67);
    expect(stderr).toContain('CAPTION_MAIL_FILTER_MAP');
  });

  it('takes the filter map from .env.local when the environment is silent', async () => {
    const at = bed(BOTH_LISTS);
    appendFileSync(at.envFile, `CAPTION_MAIL_FILTER_MAP=${at.filterMap}\n`, 'utf8');
    const { exitCode } = await run(
      { ...at, env: { ...at.env, CAPTION_MAIL_FILTER_MAP: '' } },
      ['2026-12-19'],
    );

    expect(exitCode).toBe(0);
  });

  it('prints without consulting the server at all', async () => {
    const at = bed({ ...BOTH_LISTS, filter: null });
    const { exitCode, stdout } = await run(at, ['--print', '2026-12-19']);

    expect(exitCode).toBe(0);
    expect(bodyOf(stdout)).toContain(FR.trimEnd());
  });
});

describe('mail-captions.sh, handing the message over', () => {
  it('hands the composed message to sendmail', async () => {
    const at = bed(BOTH_LISTS);
    const printed = await run(at, ['--print', '2026-12-19']);
    const { exitCode } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(0);
    expect(readFileSync(at.sent, 'utf8')).toBe(`${printed.stdout}\n`);
  });

  it('asks sendmail to read the recipient off the headers', async () => {
    const at = bed(BOTH_LISTS);
    await run(at, ['2026-12-19']);

    expect(readFileSync(`${at.sent}.argv`, 'utf8').trim().split('\n')).toEqual([
      '-t',
      '-i',
    ]);
  });

  it('fails loudly when sendmail will not take it', async () => {
    const at = bed({ ...BOTH_LISTS, sendmailExit: 1 });
    const { exitCode, stderr } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(68);
    expect(stderr).toMatch(/sendmail-stub/);
  });

  it('says what it sent and which lists it covered', async () => {
    const at = bed(BOTH_LISTS);
    const { stdout } = await run(at, ['2026-12-19']);

    expect(stdout).toContain('2026-12-19');
    expect(stdout).toContain('fr');
    expect(stdout).toContain('coop-medias');
  });
});

describe('mail-captions.sh, staying 7-bit clean for the encrypting filter', () => {
  it('carries the captions as base64, decoding to their exact bytes', async () => {
    const at = bed(BOTH_LISTS);
    const { exitCode, stdout } = await run(at, ['--print', '2026-12-19']);

    expect(exitCode).toBe(0);
    expect(stdout).toMatch(/^Content-Transfer-Encoding: base64$/m);
    expect(bodyOf(stdout)).toContain(FR.trimEnd());
    expect(bodyOf(stdout)).toContain(COOP.trimEnd());
  });

  it('puts not one non-ASCII byte on the wire', async () => {
    const caption = 'Première ligne : @artefr · 🔗 revue-de-presse.org\n';
    const at = bed({ captions: { '2026-12-19.caption.txt': caption } });
    const { stdout } = await run(at, ['--print', '2026-12-19']);

    expect(/^[\x00-\x7F]*$/.test(stdout)).toBe(true);
    expect(bodyOf(stdout)).toContain(caption.trimEnd());
  });

  it('encodes a subject that holds more than ASCII', async () => {
    const at = bed(BOTH_LISTS);
    const { stdout } = await run(at, ['--print', '2026-12-19']);

    expect(stdout).toMatch(/^Subject: =\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=$/m);
    expect(subjectOf(stdout)).toBe('Légendes TikTok 2026-12-19');
  });

  it('leaves a subject that is already ASCII alone', async () => {
    const at = bed({ ...BOTH_LISTS, prefix: 'TikTok captions' });
    const { stdout } = await run(at, ['--print', '2026-12-19']);

    expect(stdout).toMatch(/^Subject: TikTok captions 2026-12-19$/m);
  });
});

describe('mail-captions.sh, guard cases the first review found', () => {
  it('refuses when the filter rule is commented out', async () => {
    const at = bed({
      ...BOTH_LISTS,
      filter: `# /^To:.*${RECIPIENT.replace(/\./g, '\\.')}/ FILTER encrypt:dummy\n`,
    });
    const { exitCode } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(67);
    expect(existsSync(at.sent)).toBe(false);
  });

  it('refuses when the filtered address merely starts with the recipient', async () => {
    const at = bed({
      ...BOTH_LISTS,
      filter: `/^To:.*${RECIPIENT.replace(/\./g, '\\.')}\\.invalid/ FILTER encrypt:dummy\n`,
    });
    const { exitCode } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(67);
    expect(existsSync(at.sent)).toBe(false);
  });

  it('accepts a filter whatever the transport is called', async () => {
    const at = bed({
      ...BOTH_LISTS,
      filter: `/^To:.*${RECIPIENT.replace(/\./g, '\\.')}/ FILTER whatever-it-is-called:dummy\n`,
    });
    const { exitCode } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(0);
  });

  it('previews when --print comes after the date', async () => {
    const at = bed(BOTH_LISTS);
    const { exitCode, stdout } = await run(at, ['2026-12-19', '--print']);

    expect(exitCode).toBe(0);
    expect(bodyOf(stdout)).toContain(FR.trimEnd());
    expect(existsSync(at.sent)).toBe(false);
  });

  it('refuses an argument it does not understand', async () => {
    const at = bed(BOTH_LISTS);
    const { exitCode, stderr } = await run(at, ['2026-12-19', 'extra']);

    expect(exitCode).toBe(64);
    expect(stderr).toContain('extra');
    expect(existsSync(at.sent)).toBe(false);
  });

  it('refuses when a caption is there but cannot be read', async () => {
    const at = bed(BOTH_LISTS);
    chmodSync(join(at.outDir, '2026-12-19.caption.txt'), 0o000);
    const { exitCode, stderr } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(69);
    expect(stderr).toContain('2026-12-19.caption.txt');
    expect(existsSync(at.sent)).toBe(false);
  });

  it('never mails a partial set as though it were whole', async () => {
    const at = bed(BOTH_LISTS);
    chmodSync(join(at.outDir, '2026-12-19-coop-medias.caption.txt'), 0o000);
    const { exitCode } = await run(at, ['2026-12-19']);

    expect(exitCode).toBe(69);
    expect(existsSync(at.sent)).toBe(false);
  });
});
