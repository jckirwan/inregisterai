// A build assertion on the built page. Its script and stylesheet have names that say what is in them, so vercel.json may let a
// browser keep them for good. It preloads brand A's fonts before its stylesheet, and every font and picture it carries is asked
// for on this site's own address, also when the build follows a registry (built with INREGISTER_URL). It has an icon.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { htmlFileFor, pageRoutes } from '../../packages/web/mock/routes.ts';

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
const definition = JSON.parse(readFileSync(here('../../generated/web/definition.json'), 'utf8')) as { fonts?: { base: string; preload: Record<string, string[]> } };
const base = definition.fonts?.base ?? '';
const onThisSite = (url: string): string => (base !== '' && url.startsWith(base) ? url.slice(base.length) : url);
const preloads = (brand: string): string[] => (definition.fonts?.preload[brand] ?? []).map(onThisSite);
const wanted = preloads('a');
const html = readFileSync(here('./dist/index.html'), 'utf8');
const problems: string[] = [];

const script = /<script\b[^>]* src="(\/static\/main\.[0-9a-f]{8,}\.js)"/.exec(html)?.[1];
const sheet = /<link\b[^>]*href="(\/static\/main\.[0-9a-f]{8,}\.css)"/.exec(html)?.[1];
if (script === undefined || !existsSync(here(`./dist${script}`))) problems.push('dist/index.html has no script under /static/ with a hash in its name');
if (sheet === undefined || !existsSync(here(`./dist${sheet}`))) problems.push('dist/index.html has no stylesheet under /static/ with a hash in its name');

if (wanted.length === 0) problems.push('brand A has no fonts to preload');
for (const url of wanted) {
  const link = `<link rel="preload" href="${url}" as="font" type="font/woff2" crossorigin>`;
  if (!html.includes(link)) problems.push(`dist/index.html has no preload for ${url}`);
  else if (html.indexOf(link) > html.indexOf('rel="stylesheet"')) problems.push(`the preload for ${url} comes after the stylesheet`);
}
if (base !== '' && !html.includes(`<link rel="preconnect" href="${base}" crossorigin>`)) problems.push(`dist/index.html has no preconnect to ${base}, which its data comes from`);
const others = Object.keys(definition.fonts?.preload ?? {}).filter(brand => brand !== 'a').flatMap(preloads).filter(url => !wanted.includes(url));
for (const url of others) if (html.includes(`<link rel="preload" href="${url}"`)) problems.push(`dist/index.html preloads a font of another brand: ${url}`);

// Every font and picture file the page or its stylesheet names is in the build, and none is asked of another origin.
const css = sheet === undefined ? '' : readFileSync(here(`./dist${sheet}`), 'utf8');
const files = new Set([...`${html}\n${css}`.matchAll(/(https?:\/\/[^/"')\s]+)?(\/assets\/files\/[0-9a-f]{64}\.[a-z0-9]+)/g)].map(([address]) => address));
if (files.size === 0) problems.push('no font or picture file is named in the build');
for (const file of files) if (!existsSync(here(`./dist${file}`))) problems.push(`${file} is not a file of this build`);

for (const [, href = ''] of html.matchAll(/<link rel="icon" href="([^"]+)"/g)) if (!existsSync(here(`./dist${href}`))) problems.push(`the icon ${href} is missing`);
if (!existsSync(here('./dist/favicon.ico'))) problems.push('dist/favicon.ico is missing, so a browser that asks for it gets the page');

// The comment that has the browser make the script ready as it downloads (rspack.config.ts). Without it a slow phone stands still longer.
for (const name of readdirSync(here('./dist/static')).filter(one => /^main\..*js$/.test(one))) {
  if (!readFileSync(here(`./dist/static/${name}`), 'utf8').startsWith('//# allFunctionsCalledOnLoad\n')) problems.push(`${name} does not ask to be made ready as it downloads`);
}

// Each page is drawn ahead, in an HTML file of its own. It holds its words and its first styles, so it paints before any script
// has run (record 0144).
let drawn = 0;
for (const route of pageRoutes()) {
  const file = here(`./dist/${htmlFileFor(route)}`);
  const page = existsSync(file) ? readFileSync(file, 'utf8') : '';
  if (page === '') problems.push(`${route} has no HTML at dist/${htmlFileFor(route)}`);
  if (page.includes('<div id="root"></div>')) {
    problems.push(`${route} is not drawn`);
    continue;
  }
  drawn += 1;
  if (!/<main\b/.test(page) || !page.includes('data-ir-page=') || !page.includes('<style data-ir-first>')) problems.push(`${route} is not whole in dist/${htmlFileFor(route)}`);
  if (page.replace(/<noscript>.*?<\/noscript>/s, '').includes('rel="stylesheet"')) problems.push(`${route} waits for a stylesheet before it paints`);
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`dist/index.html preloads ${wanted.length} font file(s) for brand A, and all ${files.size} font and picture files it names are in the build. ${drawn} of ${pageRoutes().length} pages are drawn ahead.`);
