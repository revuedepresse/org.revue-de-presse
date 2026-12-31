
import { chromium } from 'playwright';
import { execFile } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { promisify } from 'node:util';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertChoreography,
  studioChoreography,
  type PrivacyLevel,
  type StudioStep,
} from '../src/studio/choreography.ts';
import { beat, ensureCursor, humanClick, humanType, installCursor, pause } from '../src/studio/humanInput.ts';

function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')
    ? process.argv[i + 1]
    : fallback;
}

const has = (name: string): boolean => process.argv.includes(`--${name}`);

const pace = Math.max(0.15, Number(arg('pace', '1')) || 1);
const at = (ms: number): number => Math.max(120, Math.round(ms * pace));

const baseUrl = arg('url', process.env.STUDIO_URL ?? 'http://127.0.0.1:3001')!;
const studioToken = process.env.STUDIO_TOKEN;
const date = arg('date');
const level = (arg('level', 'SELF_ONLY') as PrivacyLevel)!;

if (!date) {
  process.stderr.write(
    'usage: tsx bin/drive-studio.ts --date YYYY-MM-DD [--level L] [--pace 0.5] [--commercial] [--confirm]\n',
  );
  process.exit(64);
}

const steps = studioChoreography({
  date,
  level,
  commercial: has('commercial'),
  confirm: has('confirm'),
});

assertChoreography(steps);

const recordName = arg('record');
const VIEWPORT = { width: 1280, height: 900 };
const HERE = resolve(fileURLToPath(import.meta.url), '..', '..');
const AUDIT_DIR = resolve(HERE, 'out', 'audit');
const rawDir = resolve(AUDIT_DIR, '.raw');

if (recordName) {
  if (!/^[a-z0-9-]+$/.test(recordName)) {
    throw new Error(`--record name must be lowercase letters, digits and hyphens: got '${recordName}'`);
  }
  mkdirSync(rawDir, { recursive: true });
}

const browser = await chromium.launch({ headless: Boolean(recordName), slowMo: 90 });
const context = await browser.newContext({
  viewport: VIEWPORT,
  ...(studioToken ? { httpCredentials: { username: 'studio', password: studioToken } } : {}),
  ...(recordName ? { recordVideo: { dir: rawDir, size: VIEWPORT } } : {}),
});
const page = await context.newPage();
await installCursor(page);

async function run(step: StudioStep): Promise<void> {
  switch (step.kind) {
    case 'open': {
      await page.goto(`${baseUrl}/studio/tiktok`, { waitUntil: 'load' });
      await ensureCursor(page);
      await beat(page, step.caption, at(1200));
      return;
    }

    case 'await-creator': {
      await page.locator('.creator__name').waitFor({ state: 'visible', timeout: 30_000 });
      const who = await page.locator('.creator__name').innerText();
      await beat(page, `${step.caption} — ${who}`, at(1100));
      return;
    }

    case 'pick-date': {
      const field = page.locator('select');
      await field.waitFor({ state: 'visible', timeout: 20_000 });
      const offered = await field.locator(`option[value="${step.date}"]`).count();
      if (offered === 0) {
        const days = await field.locator('option').allTextContents();
        throw new Error(`no render for ${step.date}; the page offers: ${days.join(', ') || 'none'}`);
      }
      await humanClick(page, field);
      await field.selectOption(step.date);
      await page.waitForTimeout(at(800));
      await beat(page, step.caption, at(900));
      return;
    }

    case 'play-preview': {
      const video = page.locator('.phone__video');
      await video.waitFor({ state: 'visible', timeout: 15_000 });
      await humanClick(page, video);
      await beat(page, step.caption, at(2600));
      return;
    }

    case 'write-caption': {
      const field = page.locator('textarea');
      await field.scrollIntoViewIfNeeded();
      await humanClick(page, field);
      await humanType(page, field, step.text);
      await beat(page, step.caption, at(1200));
      return;
    }

    case 'show-gate': {
      const button = page.getByRole('button', { name: /Publier sur TikTok/ });
      const disabled = await button.isDisabled();
      if (!disabled) {
        throw new Error('confirm button is enabled before a visibility was chosen — not filming that');
      }
      const checked = await page.locator('input[name="tiktok-privacy"]:checked').count();
      if (checked !== 0) {
        throw new Error(`a visibility is preselected (${checked} checked) — TikTok requires none`);
      }
      await beat(page, step.caption, at(1700));
      return;
    }

    case 'choose-privacy': {
      const radio = page.locator(`input[name="tiktok-privacy"][value="${step.level}"]`);
      if ((await radio.count()) === 0) {
        throw new Error(`this account does not offer ${step.level}; pick another --level`);
      }
      await humanClick(page, radio);
      await beat(page, step.caption, at(1300));
      return;
    }

    case 'show-interactions': {
      await page.locator('.interactions').scrollIntoViewIfNeeded();
      await beat(page, step.caption, at(1500));
      return;
    }

    case 'disclose-commercial': {
      const toggle = page.locator('.disclosure__row input').first();
      await humanClick(page, toggle);
      await pause(page, at(600));
      const kind = page
        .locator('.disclosure__row--nested input')
        .nth(step.brandedContent ? 1 : 0);
      await humanClick(page, kind);
      await beat(page, step.caption, at(1700));
      return;
    }

    case 'confirm': {
      const button = page.getByRole('button', { name: /Publier sur TikTok/ });
      if (await button.isDisabled()) {
        throw new Error('confirm is still disabled: the choices do not satisfy the page');
      }
      await humanClick(page, button);
      await beat(page, step.caption, at(1100));
      return;
    }

    case 'await-outcome': {
      const terminal = /terminée|échoué|brouillon|en ligne/i;
      await page.waitForFunction(
        `!!document.querySelector('.notice--error, .notice--done')
         || /terminée|échoué|brouillon|en ligne/i.test(document.querySelector('.studio__form')?.innerText || '')`,
        undefined,
        { timeout: 180_000 },
      );
      const notices = await page.locator('.notice').allInnerTexts();
      const outcome = notices.find((t) => terminal.test(t)) ?? notices.join(' / ');
      await page
        .locator('.notice--inbox, .notice--done, .notice--error, .notice')
        .last()
        .scrollIntoViewIfNeeded();
      await beat(page, `${step.caption} — ${outcome}`, at(4500));
      return;
    }
  }
}

try {
  for (const step of steps) {
    await run(step);
  }

  if (!has('confirm')) {
    process.stdout.write('\nRehearsal complete: the button is live and nothing was published.\n');
    process.stdout.write('Re-run with --confirm to post, or take the mouse yourself.\n');
  }

  await pause(page, at(3000));
} finally {
  const video = page.video();
  await context.close();
  await browser.close();

  if (recordName && video) {
    const webm = await video.path();
    const mp4 = resolve(AUDIT_DIR, `${recordName}.mp4`);
    await promisify(execFile)('ffmpeg', [
      '-nostdin', '-loglevel', 'error', '-y',
      '-i', webm,
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '26',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      mp4,
    ]);
    rmSync(rawDir, { recursive: true, force: true });
    process.stdout.write(`\nrecorded ${mp4}\n`);
  }
}
