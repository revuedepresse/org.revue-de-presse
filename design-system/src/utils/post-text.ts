// Reproduced post text, prepared for two criteria the site cannot satisfy by
// writing better markup of its own: the text is someone else's.
//
// The rules here are deliberately narrow. Anything this function is unsure
// about it leaves as plain text, because the failure mode of guessing is
// worse than the failure mode of abstaining: a name announced as a quotation,
// or an emoji silenced that carried the author's feeling.

export type TextPiece = {
  kind: 'text' | 'quote' | 'decoration';
  value: string;
};

// Arrows and pointing hands, as they appear in these posts: before a link or
// a source, standing in for "see this". They repeat what the sentence and the
// link already say, which is what makes them decorative under criterion 13.6
// rather than informative.
//
// Deliberately not every emoji. One with a name — a heart, a flag, a face —
// has its meaning announced by assistive technologies already, which is the
// criterion's own second condition, and no alternative this code invented
// would be the author's.
const DECORATIVE = /[\u27A1\u2B05\u2B06\u2B07\u2192\u2190\u2191\u2193\u25B6\u25C0]\uFE0F?|[\u{1F446}-\u{1F449}]\uFE0F?|\u{1F447}\uFE0F?|\u{1F517}\uFE0F?/gu;

// A quotation, not a name: enough words that it reads as something said.
// « Le Canard » is a newspaper; « la nuit a été plus longue que prévu » is a
// citation, and only the second wants a <q>.
const MIN_WORDS_IN_A_CITATION = 4;

const wordCount = (s: string): number => s.trim().split(/\s+/).filter(Boolean).length;

// Only where a line actually ends. This runs on each run of text the card
// splits out, so an end-of-string anchor would eat the space that separates
// a word from the mention or link beginning the next run.
const withoutTrailingSpaces = (s: string): string => s.replace(/[ \t]+(?=\r?\n)/g, '');
// Spaces before a line break only. A span handed to this function can end
// mid-sentence — the card splits a body at each mention and link — so the
// space at its end belongs to the author's text.
const withoutTrailingSpaces = (s: string): string => s.replace(/[ \t]+(?=\n)/g, '');

export const refinePostText = (raw: string): TextPiece[] => {
  const value = withoutTrailingSpaces(raw);
  const pieces: TextPiece[] = [];

  const push = (kind: TextPiece['kind'], v: string) => {
    if (v === '') return;
    const last = pieces[pieces.length - 1];
    if (kind === 'text' && last && last.kind === 'text') last.value += v;
    else pieces.push({ kind, value: v });
  };

  // Decorations are found inside the text spans a quotation leaves behind, so
  // the quotation pass runs first and the decoration pass runs within it.
  const splitDecorations = (text: string) => {
    let last = 0;
    DECORATIVE.lastIndex = 0;
    let m = DECORATIVE.exec(text);
    while (m !== null) {
      push('text', text.slice(last, m.index));
      push('decoration', m[0]);
      last = m.index + m[0].length;
      m = DECORATIVE.exec(text);
    }
    push('text', text.slice(last));
  };

  const quoted = /«\s*([^«»]+?)\s*»/g;
  let last = 0;
  let m = quoted.exec(value);
  while (m !== null) {
    const inner = m[1] ?? '';
    if (inner !== '' && wordCount(inner) >= MIN_WORDS_IN_A_CITATION) {
      splitDecorations(value.slice(last, m.index));
      push('quote', inner);
      last = m.index + m[0].length;
    }
    m = quoted.exec(value);
  }
  splitDecorations(value.slice(last));

  return pieces;
};
