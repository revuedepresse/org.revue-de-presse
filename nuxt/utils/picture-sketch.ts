/**
 * A picture told in a few ellipses, drawn while the picture itself arrives.
 *
 * The API sends a short code: a version, the colour of the ground, then
 * eight characters an ellipse. Those are its centre, its two radii and its
 * angle in base 36, and its colour as three hexadecimal digits. Positions
 * and radii are thirty-fifths of the picture's own width and height; an
 * angle is a number of thirty-sixths of a half turn.
 */
const CODE = /^1[0-9a-f]{3}(?:[0-9a-z]{5}[0-9a-f]{3}){0,32}$/;
const ELLIPSE = /(.)(.)(.)(.)(.)(...)/g;

const DEGREES = 5;

const ellipseOf = ([, x, y, across, down, turn, colour]: RegExpMatchArray): string => {
  const [left, top, wide, high, angle] = [x, y, across, down, turn].map((digit) =>
    Number.parseInt(digit ?? '0', 36),
  );

  return (
    `<ellipse rx='${wide}' ry='${high}' fill='#${colour}' ` +
    `transform='translate(${left} ${top})rotate(${(angle ?? 0) * DEGREES})'/>`
  );
};

/** The drawing of a sketch, or nothing for a code that is not one. */
export const sketchSvg = (code: string | null | undefined): string | undefined => {
  if (typeof code !== 'string' || !CODE.test(code)) return undefined;

  const ellipses = [...code.slice(4).matchAll(ELLIPSE)].map(ellipseOf).join('');

  return (
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 35 35' preserveAspectRatio='none'>" +
    "<filter id='b'><feGaussianBlur stdDeviation='.8'/></filter>" +
    `<path fill='#${code.slice(1, 4)}' d='M0 0h35v35H0z'/>` +
    `<g fill-opacity='.6' filter='url(#b)'>${ellipses}</g></svg>`
  );
};

/** The same drawing as an address, safe inside an unquoted CSS `url()`. */
export const sketchAddress = (code: string | null | undefined): string | undefined => {
  const svg = sketchSvg(code);

  return svg === undefined
    ? undefined
    : `data:image/svg+xml,${svg.replace(/[%#<>"'() ]/g, (sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`)}`;
};
