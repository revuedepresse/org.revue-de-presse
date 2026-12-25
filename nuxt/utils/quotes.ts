// The quoted sentence of a publication, made readable.
//
// The stored text is one decode step short of plain prose: it arrives wrapped
// in a pair of quotation marks, with its own quotes and apostrophes escaped and
// its line breaks written as the two characters \ and n. Rendered as-is a quote
// reads `"\"À cause de vous\" ... d\'extrême droite"`.

// Long enough for a sentence, short enough that a card stays one screen.
export const QUOTE_LIMIT = 220;

const LINK = /\b(?:https?:\/\/|www\.)\S+/gi;

// The prose itself, with the source's escaping undone and the post's own link
// removed, at whatever length it runs to. What a card shows is this, cut to
// fit; what the corpus is read from is this, whole.
export const plainText = (raw: string): string => {
  let text = raw;

  // A line break a few posts carry escaped twice. Undone before the pass
  // below, where it is still the three characters \\n and cannot be confused
  // with a backslash the source meant to keep: after that pass both read the
  // same.
  text = text.replace(/\\\\[nr]/g, ' ');

  // The source's own escaping, undone in a single pass: a decoded character
  // must not be read as an escape again, so `\x5c` becomes a backslash and the
  // letter after it stays a letter.
  //
  // Beyond the line breaks, the source hex-escapes the non-breaking space
  // French typography puts before a colon or inside a quotation, and puts a
  // stray backslash before the character that follows. Anything still carrying
  // a backslash before an ordinary character means that: drop it.
  text = text.replace(
    /\\(?:x([0-9a-fA-F]{2})|u([0-9a-fA-F]{4})|([\s\S]))/g,
    (_match, hex?: string, unicode?: string, single?: string) => {
      if (hex !== undefined) return String.fromCharCode(parseInt(hex, 16));
      if (unicode !== undefined) return String.fromCharCode(parseInt(unicode, 16));
      if (single === 'n' || single === 'r' || single === 't') return ' ';
      return single ?? '';
    },
  );

  text = text.replace(/[\s\u00a0]+/g, ' ').trim();

  // Only a pair that wraps the whole thing: a quotation inside the sentence is
  // the outlet quoting someone, and belongs to the reader. Stripped before the
  // links, or a closing mark swallowed by a trailing URL would survive alone.
  if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
    text = text.slice(1, -1).trim();
  }

  // A trailing link is the post pointing at itself, not part of the sentence.
  text = text.replace(LINK, ' ').replace(/\s+/g, ' ').trim();

  // An arrow or a pointing hand introduced the link that has just been
  // removed, and now points at nothing.
  text = text.replace(/[\s:·—–-]*[\u27a1\u2192\u2b07\u261d\u{1f449}\u{1f447}\u{1f4cd}\ufe0f]+\s*$/u, '').trim();

  // What is left of a post that was only a link is punctuation, not a quote.
  if (!/\p{L}|\p{N}/u.test(text)) return '';

  return text;
};

export const cleanQuote = (raw: string): string => {
  const text = plainText(raw);

  if (text.length <= QUOTE_LIMIT) return text;

  const cut = text.slice(0, QUOTE_LIMIT);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:]+$/, '')}…`;
};
