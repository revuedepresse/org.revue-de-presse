/**
 * Text that came from elsewhere, safe to print on a terminal: a control byte
 * is written out rather than obeyed. A line feed stays a line feed.
 */
export const printable = (text: string): string =>
  text.replace(
    // eslint-disable-next-line no-control-regex
    /[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g,
    (byte) => `\\x${byte.charCodeAt(0).toString(16).padStart(2, '0')}`,
  );
