import { isRefused, lookedAt, readRules } from '../../utils/refused-crawlers.ts';

declare const Netlify: { env: { get(name: string): string | undefined } };

const PAGE = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>403 — Accès refusé · Access refused</title>
<style>body{font:1.1rem/1.6 system-ui,sans-serif;max-width:38rem;margin:12vh auto;padding:0 1.5rem;color:#222;background:#fff}h1{font-size:1.5rem}</style>
</head>
<body>
<h1>Accès refusé</h1>
<p>Revue de presse ne sert pas les robots qui recopient le site. Ce refus est définitif : inutile de réessayer.</p>
<p><a href="/fr-FR/conditions-utilisation">Conditions d’utilisation</a></p>
<section lang="en">
<h1>Access refused</h1>
<p>Revue de presse does not serve robots that copy the site. This refusal is permanent: there is no use in trying again.</p>
<p><a href="/en-US/terms-of-use">Terms of use</a></p>
</section>
</body>
</html>
`;

const rules = () => {
  const setting = Netlify.env.get('REFUSAL_RULES');
  if (!setting && Netlify.env.get('CONTEXT') === 'production') {
    throw new Error('REFUSAL_RULES is not set: the site would refuse nobody');
  }
  return readRules(setting);
};

export default (request: Request, context: { ip: string }): Response | undefined => {
  const refused = isRefused({
    agent: request.headers.get('user-agent') ?? '',
    path: new URL(request.url).pathname,
    address: context.ip,
  }, rules());
  if (!refused) return undefined;

  return new Response(request.method === 'HEAD' ? null : PAGE, {
    status: 403,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
    },
  });
};

// Read while the site is built: a change to the rules needs a new deploy.
export const config = {
  path: '/*',
  // What a refused crawler must still be able to read: that it is refused, and
  // on what terms the site may be used.
  excludedPath: [
    '/robots.txt',
    '/conditions-utilisation',
    '/fr-FR/conditions-utilisation',
    '/en-US/terms-of-use',
    '/.well-known/*',
    '/well-known/*',
  ],
  header: { 'user-agent': lookedAt(rules()) },
  // A fault here must cost a refusal, never a page.
  onError: 'bypass',
};
