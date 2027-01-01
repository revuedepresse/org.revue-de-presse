/**
 * How wide a card's picture is, for the browser to choose a copy by. A dense
 * phone is told less than the truth: two pixels to a point look the same
 * there as three, for about a third of the bytes.
 */
export const LONE_PICTURE =
  '(min-width: 40rem) 540px, (min-resolution: 2.5dppx) calc(60vw - 41px), calc(100vw - 68px)';
export const PICTURE_AMONG_OTHERS = '(min-width: 40rem) 270px, 45vw';
