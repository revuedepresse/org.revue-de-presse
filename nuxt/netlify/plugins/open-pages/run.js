import { keepPages, reportKept } from './open-pages.js';

const result = await keepPages(process.argv[2] ?? 'https://revue-de-presse.org');
console.log(reportKept(result));
if (result.opened.some(({ status }) => status !== 200)) process.exitCode = 1;
