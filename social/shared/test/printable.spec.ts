import { describe, expect, it } from 'vitest';
import { printable } from '../src/printable.ts';

describe('remote text on a terminal', () => {
  it('shows a control byte instead of obeying it', () => {
    expect(printable('a\u001b]0;owned\u0007b\u009b2Jc\rd\u007f')).toBe(
      'a\\x1b]0;owned\\x07b\\x9b2Jc\\x0dd\\x7f',
    );
  });

  it('leaves lines, accents and emoji as they were written', () => {
    const text = 'L’été à Paris\n« déjà » 🗞️👩‍🚀';
    expect(printable(text)).toBe(text);
  });
});
