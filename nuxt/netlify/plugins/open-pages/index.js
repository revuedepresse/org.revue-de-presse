import { keepPages, openPages, report, reportKept } from './open-pages.js';

// Runs once the deploy is out, which is also when the edge has been emptied.
export const onSuccess = async () => {
  const { CONTEXT, URL: site, DEPLOY_PRIME_URL: preview } = process.env;
  if (CONTEXT === 'production' && site) {
    console.log(reportKept(await keepPages(site)));
  } else if (preview) {
    console.log(report(await openPages(preview)));
  }
};
