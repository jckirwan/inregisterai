/**
 * Writes the base icon set (Lucide) and the sample's second set (Material Symbols) as icon-set files.
 * Run with `bun tools/icons/build-sets.ts` after raising either dev dependency. The files are committed; nothing
 * reads the packages at run time.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FILLED, FLIP, MATERIAL, OLD_NAMES } from './names.ts';

type Node = [string, Record<string, string>];
const root = join(import.meta.dir, '..', '..');
const modules = join(root, 'node_modules');
const version = (pkg: string): string => (JSON.parse(readFileSync(join(modules, pkg, 'package.json'), 'utf8')) as { version: string }).version;

const lucideNodes = JSON.parse(readFileSync(join(modules, 'lucide-static', 'icon-nodes.json'), 'utf8')) as Record<string, Node[]>;
const missing = [...Object.values(OLD_NAMES), ...Object.keys(MATERIAL), ...FLIP].filter(name => lucideNodes[name] === undefined);
if (missing.length > 0) throw new Error(`Lucide has no icon named ${missing.join(', ')}. Update tools/icons/names.ts.`);

const sorted = <T>(record: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));

const lucide = {
  name: 'lucide',
  kind: 'icon-set',
  style: 'line',
  viewBox: '0 0 24 24',
  licence: `ISC (parts MIT, from Feather). Lucide ${version('lucide-static')}, https://lucide.dev`,
  aliases: sorted({ ...OLD_NAMES }),
  flip: [...FLIP],
  icons: sorted({ ...lucideNodes, ...Object.fromEntries(FILLED.map(name => [`${name}-filled`, (lucideNodes[name] as Node[]).map(([tag, attributes]) => [tag, { ...attributes, fill: 'currentColor' }] as Node)])) }),
};

const materialIcons: Record<string, Node[]> = {};
const materialNames = [...Object.values(MATERIAL), ...FILLED.map(name => `${MATERIAL[name] as string}-fill`)];
for (const own of materialNames) {
  const svg = readFileSync(join(modules, '@material-symbols', 'svg-400', 'outlined', `${own}.svg`), 'utf8');
  const paths = [...svg.matchAll(/<path d="([^"]+)"\s*\/>/g)].map(match => ['path', { d: match[1] as string }] as Node);
  if (paths.length === 0) throw new Error(`No path found in the Material Symbol ${own}.`);
  materialIcons[own.replace(/-fill$/, '_filled')] = paths;
}
const material = {
  name: 'material',
  kind: 'icon-set',
  style: 'fill',
  viewBox: '0 -960 960 960',
  licence: `Apache 2.0. Material Symbols (outlined, weight 400) ${version('@material-symbols/svg-400')}, https://fonts.google.com/icons`,
  aliases: sorted(Object.fromEntries([...Object.entries(MATERIAL).filter(([shared, own]) => shared !== own), ...FILLED.map(name => [`${name}-filled`, `${MATERIAL[name] as string}_filled`] as const)])),
  flip: FLIP.map(shared => MATERIAL[shared] as string),
  icons: sorted(materialIcons),
};

writeFileSync(join(root, 'packages', 'definition', 'base', 'icons', 'lucide.json'), `${JSON.stringify(lucide)}\n`);
writeFileSync(join(root, 'definition', 'assets', 'material.json'), `${JSON.stringify(material, null, 2)}\n`);
console.log(`lucide: ${Object.keys(lucide.icons).length} icons; material: ${Object.keys(material.icons).length} icons`);
