// The spaces a French number is set with, which a reader never types and
// which several steps of the capture have proved unable to carry.
const TYPOGRAPHIC_SPACES = /[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g;

// A `\uXXXX` escape parsed as `\uXX` plus the two hex digits that were left
// over: the space itself is gone and its code point reads as digits between
// the figures it was separating. Only the space code points are repaired, and
// only where figures sit either side, so "0a" written as itself survives.
const LEAKED_SPACE = /(\d)\s?(?:200a|202f|2009|00a0|02f|0a|2f|09|a0)(\d{3})\b/gi;

export const readableText = (text: string): string =>
  text.replace(LEAKED_SPACE, '$1 $2').replace(TYPOGRAPHIC_SPACES, ' ');
