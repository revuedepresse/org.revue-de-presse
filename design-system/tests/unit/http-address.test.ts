import { describe, expect, it } from 'vitest';
import { httpAddress } from '../../src/utils/http-address';

describe('httpAddress', () => {
  it.each(['https://www.lemonde.fr/a?b=c#d', 'http://example.org', 'HTTPS://EXAMPLE.org/x'])(
    'keeps %s as it was written',
    (address) => {
      expect(httpAddress(address)).toBe(address);
    },
  );

  it.each([
    'javascript:alert(1)',
    ' java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:x',
    '//evil.example/x',
    '/relative',
    'https://',
    '',
    undefined,
    null,
    42,
  ])('takes %j for no address', (address) => {
    expect(httpAddress(address)).toBeUndefined();
  });
});
