// Where a key belongs to the control holding the focus rather than to the page.
export const FIELDS = 'input, select, textarea, [contenteditable]';
export const TYPED =
  'input:not([type="range"], [type="radio"], [type="checkbox"]), textarea, [contenteditable]';

export const isIn = (event: KeyboardEvent, selector: string): boolean =>
  event.target instanceof Element && event.target.closest(selector) !== null;
