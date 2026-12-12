// A build assertion: the built page preloads brand A's fonts before its stylesheet. Files read from this site's own
// address are in the build; files read from the registry (built with INREGISTER_URL) come with a preconnect to it.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
const definition = JSON.parse(readFileSync(here('../../generated/web/definition.json'), 'utf8')) as { fonts?: { base: string; preload: Record<string, string[]> } };
const base = definition.fonts?.base ?? '';
const wanted = definition.fonts?.preload.a ?? [];
const html = readFileSync(here('./dist/index.html'), 'utf8');
const problems: string[] = [];

if (wanted.length === 0) problems.push('brand A has no fonts to preload');
for (const url of wanted) {
  const link = `<link rel="preload" href="${url}" as="font" type="font/woff2" crossorigin>`;
  if (!html.includes(link)) problems.push(`dist/index.html has no preload for ${url}`);
  else if (html.indexOf(link) > html.indexOf('rel="stylesheet"')) problems.push(`the preload for ${url} comes after the stylesheet`);
  if (base === '' && !existsSync(here(`./dist${url}`))) problems.push(`dist${url} is missing`);
}
if (base !== '' && !html.includes(`<link rel="preconnect" href="${base}" crossorigin>`)) problems.push(`dist/index.html has no preconnect to ${base}`);
const others = Object.entries(definition.fonts?.preload ?? {}).filter(([brand]) => brand !== 'a').flatMap(([, urls]) => urls).filter(url => !wanted.includes(url));
for (const url of others) if (html.includes(url)) problems.push(`dist/index.html preloads a font of another brand: ${url}`);

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`dist/index.html preloads ${wanted.length} font file(s) for brand A, ${base === '' ? 'and they are in the build' : `from ${base}, with a preconnect`}.`);
