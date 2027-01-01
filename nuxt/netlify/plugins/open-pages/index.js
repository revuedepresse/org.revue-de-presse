import { openPages, report } from './open-pages.js';

// Runs once the deploy is out, which is also when the edge has been emptied.
export const onSuccess = async () => {
  const { CONTEXT, URL: site, DEPLOY_PRIME_URL: preview } = process.env;
  const origin = CONTEXT === 'production' ? site : preview;
  if (!origin) return;

  console.log(report(await openPages(origin)));
};
