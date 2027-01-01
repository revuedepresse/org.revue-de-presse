import { openPages, report } from './open-pages.js';

const opened = await openPages(process.argv[2] ?? 'https://revue-de-presse.org');
console.log(report(opened));
if (opened.some(({ status }) => status !== 200)) process.exitCode = 1;
