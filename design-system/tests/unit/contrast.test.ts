import { styleSheet } from './_styles';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

// RGAA 5 criteria 3.2 (contrast of text) and 3.3 (contrast of interface
// components and graphical objects) are the two that no amount of markup
// can satisfy: they are decided by the palette. The pairs below are not a
// theoretical sweep of the palette — each one is a foreground actually
// painted on that background somewhere in the components, so lightening a
// token here fails the test the same way it would fail an audit.
//
// Thresholds: 4.5 for text under 24px (or under 18.66px bold), 3 for large
// text and for non-text interface components such as focus indicators and
// control fills.

const __dirname = dirname(fileURLToPath(import.meta.url));
const tokensCssPath = join(__dirname, '../../src/tokens/tokens.css');

function parseCssVars(css: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/gim;
  for (const m of css.matchAll(re)) out[m[1]!] = m[2]!.trim();
  return out;
}

function resolve(vars: Record<string, string>, name: string, seen = 0): string {
  if (seen > 10) throw new Error(`token alias cycle at ${name}`);
  const value = vars[name];
  if (value === undefined) throw new Error(`undeclared token ${name}`);
  const ref = value.match(/^var\((--[a-z0-9-]+)\)$/i);
  return ref ? resolve(vars, ref[1]!, seen + 1) : value;
}

function toRgb(hex: string): [number, number, number] {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`not a hex colour: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = toRgb(hex);
  const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

type Pair = {
  what: string;
  fg: string;
  bg: string;
  min: number;
};

const PAIRS: Pair[] = [
  // Body and card text.
  { what: 'card body text on the page background', fg: '--color-content-text', bg: '--color-taupe-grey', min: 4.5 },
  { what: 'banner text on the dark banner', fg: '--color-content-font', bg: '--color-content-background', min: 4.5 },
  { what: 'bright brand on the dark banner', fg: '--color-brand-active', bg: '--color-content-background', min: 4.5 },

  // Secondary 12px text (`--font-size-publication-date`). It sits on white
  // cards, and on the taupe tint that rows and chosen options take on hover
  // and when selected — the tint is the worst case, so that is the one
  // asserted. SourcesPage `__handle`, NewsletterPage `__option-hint`,
  // PasswordField `__helper`, SnapshotsList `__empty`, AppHeader.
  { what: 'secondary 12px text on white cards', fg: '--color-light-grey', bg: '--color-white', min: 4.5 },
  { what: 'secondary 12px text on the hover/selected tint', fg: '--color-light-grey', bg: '--color-taupe-grey', min: 4.5 },
  { what: 'calendar days outside the shown month', fg: '--color-light-grey', bg: '--color-background-other-month', min: 4.5 },
  { what: 'calendar days not yet published', fg: '--color-light-grey', bg: '--color-background-future-date', min: 4.5 },

  // Links and link-coloured text on light ground: Link, AppHeader, Button
  // secondary, CalendarMonthBar hover.
  { what: 'link text on white', fg: '--link-fg-on-light', bg: '--color-white', min: 4.5 },
  { what: 'link text on the page background', fg: '--link-fg-on-light', bg: '--color-taupe-grey', min: 4.5 },

  // Buttons. The primary button paints white on brand; hovering swaps the
  // background, so the hover pair has to clear the bar on its own.
  { what: 'primary button label at rest', fg: '--button-fg-primary', bg: '--button-bg-primary', min: 4.5 },
  { what: 'primary button label on hover', fg: '--button-fg-primary', bg: '--button-bg-primary-hover', min: 4.5 },
  { what: 'secondary button label on white', fg: '--button-fg-secondary', bg: '--color-white', min: 4.5 },
  { what: 'secondary button border on white', fg: '--button-border-secondary', bg: '--color-white', min: 3 },

  { what: 'offline notice text on its strip', fg: '--color-content-text', bg: '--color-white', min: 4.5 },
  { what: 'offline notice icon on its strip', fg: '--color-brand', bg: '--color-white', min: 3 },

  // Alert and form error.
  { what: 'empty-state alert text on its amber ground', fg: '--alert-fg-empty', bg: '--alert-bg-empty', min: 4.5 },
  { what: 'field error text on white', fg: '--form-error-fg', bg: '--color-white', min: 4.5 },
  { what: 'field error border on white', fg: '--input-border-error', bg: '--color-white', min: 3 },

  // Non-text interface components (RGAA 3.3): the focus ring has to be
  // visible against both grounds it is ever drawn on, and the checkbox fill
  // against white.
  { what: 'focus ring on white', fg: '--focus-ring', bg: '--color-white', min: 3 },
  { what: 'focus ring on the page background', fg: '--focus-ring', bg: '--color-taupe-grey', min: 3 },
  { what: 'checkbox fill on white', fg: '--checkbox-accent', bg: '--color-white', min: 3 },

  // Calendar weekday headers and the chosen day.
  { what: 'calendar weekday headers on white', fg: '--color-brand', bg: '--color-white', min: 4.5 },
  { what: 'the chosen calendar day', fg: '--color-white', bg: '--color-brand', min: 4.5 },

  // Vanity metrics keep their counts on tinted pills.
  { what: 'like count on its pill', fg: '--color-vanity-metric-like', bg: '--color-vanity-metric-like-bg', min: 4.5 },
  { what: 'repost count on its pill', fg: '--color-vanity-metric-retweet', bg: '--color-vanity-metric-retweet-bg', min: 4.5 },

  // The year review reads on the same ground as the rest of the site, so its
  // own foregrounds clear the bar on that ground: the prose, the counts under
  // a quote, which are the pill colours without the pill, and the two press
  // names, the only coloured headings the review draws.
  { what: 'the review’s prose on its ground', fg: '--color-content-text', bg: '--color-review-background', min: 4.5 },
  { what: 'like count on the review’s ground', fg: '--color-vanity-metric-like', bg: '--color-review-background', min: 4.5 },
  { what: 'repost count on the review’s ground', fg: '--color-vanity-metric-retweet', bg: '--color-review-background', min: 4.5 },
  { what: 'the established press name on the review’s ground', fg: '--press-left-text', bg: '--color-review-background', min: 4.5 },
  { what: 'the independent press name on the review’s ground', fg: '--press-right-text', bg: '--color-review-background', min: 4.5 },

  // The two presses are told apart by colour in the sparklines and the bars
  // as well as by name, which RGAA 3.3 holds to 3:1.
  { what: 'the established press bar on the review’s ground', fg: '--press-left', bg: '--color-review-background', min: 3 },
  { what: 'the independent press bar on the review’s ground', fg: '--press-right', bg: '--color-review-background', min: 3 },
  // A control's own boundary is what tells a reader where the control is.
  // RGAA 5 criterion 3.3 holds it to 3:1 against each ground it is drawn
  // on, and the border was painted on all three at once.
  { what: 'a control’s border on white', fg: '--color-border', bg: '--color-white', min: 3 },
  { what: 'a control’s border on the review’s ground', fg: '--color-border', bg: '--color-review-background', min: 3 },
  { what: 'a control’s border on the taupe tint', fg: '--color-border', bg: '--color-taupe-grey', min: 3 },
];

describe('palette contrast (RGAA 5 criteria 3.2 and 3.3)', () => {
  const vars = parseCssVars(readFileSync(tokensCssPath, 'utf8'));

  for (const { what, fg, bg, min } of PAIRS) {
    it(`${what} clears ${min}:1`, () => {
      const ratio = contrastRatio(resolve(vars, fg), resolve(vars, bg));
      expect(
        Number(ratio.toFixed(2)),
        `${fg} (${resolve(vars, fg)}) on ${bg} (${resolve(vars, bg)}) is ${ratio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(min);
    });
  }
});

// The topic map paints eleven families, one hue each, and the hues are
// declared where they are used rather than as tokens — so the sweep above,
// which reads tokens.css, never saw them. A node is a graphical object that
// carries meaning, which RGAA 5 criterion 3.3 holds to 3:1 against the ground
// it is drawn on, and the map is drawn on both the review's ground and white.
describe('the topic map families (RGAA 5 criterion 3.3)', () => {
  const vars = parseCssVars(readFileSync(tokensCssPath, 'utf8'));
  const components = styleSheet();
  const inks = [...components.matchAll(/--family-ink:\s*(#[0-9a-f]{3,6})/gi)].map((m) => m[1]!);

  const grounds: [string, string][] = [
    ['the review’s ground', resolve(vars, '--color-review-background')],
    ['white', resolve(vars, '--color-white')],
  ];

  it('declares one hue per family slot', () => {
    // FAMILY_SLOTS in TopicMapPlot.vue: a twelfth family added without a hue
    // falls back to grey, and a twelfth hue added here needs its own check.
    expect(inks.length).toBe(11);
  });

  for (const [where, ground] of grounds) {
    for (const [place, ink] of inks.entries()) {
      it(`family ${place + 1} (${ink}) clears 3:1 on ${where}`, () => {
        const ratio = contrastRatio(ink, ground);
        expect(
          Number(ratio.toFixed(2)),
          `${ink} on ${ground} is ${ratio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(3);
      });
    }
  }
});

describe('contrastRatio', () => {
  it('rates black on white at 21:1', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
  });

  it('rates a colour against itself at 1:1', () => {
    expect(contrastRatio('#657786', '#657786')).toBeCloseTo(1, 10);
  });

  it('is symmetric', () => {
    expect(contrastRatio('#006663', '#ffffff')).toBeCloseTo(contrastRatio('#ffffff', '#006663'), 10);
  });

  it('expands three-digit hex', () => {
    expect(contrastRatio('#fff', '#ffffff')).toBeCloseTo(1, 10);
  });
});

// A border painted as a tint of the text colour is a border whose contrast
// nobody measured: color-mix(currentColor 20–30%, transparent) came out
// near 1.3:1 on every ground. The token is measured above; these are not.
describe('borders carry a measured colour (RGAA 5 criterion 3.3)', () => {
  const components = styleSheet();

  it('paints no border as a faint tint of the text colour', () => {
    const tinted = [...components.matchAll(/border[a-z-]*:[^;]*color-mix\([^;]*transparent[^;]*;/g)]
      .map((m) => m[0].trim());

    expect(tinted, 'these borders have no measured contrast').toEqual([]);
  });
});

// The holders' hues and the volume ramp are declared where they are used,
// like the family inks above, so the token sweep never sees them either. A
// tie and a shaded node both carry meaning, which puts them under criterion
// 3.3 at 3:1 against the ground they are drawn on.
describe('the holders and the volume ramp (RGAA 5 criterion 3.3)', () => {
  const vars = parseCssVars(readFileSync(tokensCssPath, 'utf8'));
  const components = styleSheet();

  const holders = [...components.matchAll(/--rdp-holder:\s*(#[0-9a-f]{3,6})/gi)].map((m) => m[1]!);
  const ramp = [
    ...components.matchAll(/data-volume='\d'\]\s*\{\s*fill:\s*(#[0-9a-f]{3,6})/gi),
  ].map((m) => m[1]!);

  const grounds: [string, string][] = [
    ['the review’s ground', resolve(vars, '--color-review-background')],
    ['white', resolve(vars, '--color-white')],
  ];

  it('declares one hue per kind of holder the data holds', () => {
    expect(holders.length).toBeGreaterThanOrEqual(5);
  });

  it('declares five steps of volume', () => {
    expect(ramp.length).toBe(5);
  });

  for (const [where, ground] of grounds) {
    for (const hue of holders) {
      it(`the holder hue ${hue} clears 3:1 on ${where}`, () => {
        const ratio = contrastRatio(hue, ground);

        expect(
          Number(ratio.toFixed(2)),
          `${hue} on ${ground} is ${ratio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(3);
      });
    }
  }

  // The ramp's pale steps cannot clear 3:1 against a pale ground and are not
  // asked to: each node is ringed, and it is the ring that must be seen.
  it('keeps its darkest step legible enough to carry a name', () => {
    expect(contrastRatio(ramp.at(-1)!, resolve(vars, '--color-white'))).toBeGreaterThanOrEqual(4.5);
  });

  it('separates each step from the next, so five shades read as five', () => {
    for (let step = 1; step < ramp.length; step += 1) {
      const ratio = contrastRatio(ramp[step]!, ramp[step - 1]!);

      expect(
        Number(ratio.toFixed(2)),
        `${ramp[step - 1]} and ${ramp[step]} differ by only ${ratio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(1.3);
    }
  });
});

describe('the place beside a rank move (RGAA 5 criterion 3.2)', () => {
  it('is never faded: its ground leaves no contrast to spare', () => {
    expect(/\.rdp-app__rank-move-place\s*\{([^}]*)\}/.exec(styleSheet())?.[1]).not.toMatch(/opacity/);
  });
});
