// The flag that publishes the US edition was read straight from
// process.env, which the browser does not have: the server drew /fr-FR in
// front of every French address and the client, hydrating, took it away
// again. Whoever knows the flag has to be able to say so.

import { afterEach, describe, expect, it } from 'vitest';
import { editionHome, setUsEditionEnabled, usEditionEnabled } from './editions';

afterEach(() => setUsEditionEnabled(undefined));

describe('where the edition flag comes from', () => {
  it('falls back to the environment when nobody has said', () => {
    expect(usEditionEnabled()).toBe(process.env.NUXT_PUBLIC_US_EDITION_ENABLED === 'true');
  });

  it('takes what it is told, on either side', () => {
    setUsEditionEnabled(true);
    expect(usEditionEnabled()).toBe(true);
    expect(editionHome('fr-FR')).toBe('/fr-FR');

    setUsEditionEnabled(false);
    expect(usEditionEnabled()).toBe(false);
    expect(editionHome('fr-FR')).toBe('/');
  });

  it('goes back to the environment when told nothing again', () => {
    setUsEditionEnabled(true);
    setUsEditionEnabled(undefined);
    expect(usEditionEnabled()).toBe(process.env.NUXT_PUBLIC_US_EDITION_ENABLED === 'true');
  });
});
