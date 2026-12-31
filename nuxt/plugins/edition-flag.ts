import { setUsEditionEnabled } from '@revue-de-presse/addresses';

// The addresses package reads the flag from the environment, which a browser
// does not have. Told once, on each side, server and client agree on whether
// the French edition is written with its prefix — and the server's /fr-FR
// survives hydration.
export default defineNuxtPlugin(() => {
  const { usEditionEnabled } = useRuntimeConfig().public;
  setUsEditionEnabled(usEditionEnabled === true);
});
