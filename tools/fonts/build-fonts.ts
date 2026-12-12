/**
 * Writes the sample's fonts as font assets: each WOFF2 file stored once under `definition/assets/files/`, named by
 * the SHA-256 of its bytes, and one `definition/assets/<name>.json` per font naming its faces.
 * Run with `bun tools/fonts/build-fonts.ts` after raising a `@fontsource-variable/*` dev dependency. The files are
 * committed; nothing reads the packages at run time. Every font here is under the SIL Open Font Licence 1.1.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dir, '..', '..');
const modules = join(root, 'node_modules', '@fontsource-variable');
const assets = join(root, 'definition', 'assets');
const filesDir = join(assets, 'files');

/** Latin and Latin extended: English and most of Western, Central and Northern Europe. */
const SUBSETS = ['latin', 'latin-ext'] as const;

interface Source {
  readonly name: string;
  readonly pkg: string;
  readonly family: string;
  readonly fallback: 'sans' | 'serif' | 'mono';
  /** The package's stylesheets to read: the axis files, upright then italic. */
  readonly css: readonly string[];
}

const SOURCES: readonly Source[] = [
  { name: 'archivo', pkg: 'archivo', family: 'Archivo', fallback: 'sans', css: ['wdth.css', 'wdth-italic.css'] },
  { name: 'figtree', pkg: 'figtree', family: 'Figtree', fallback: 'sans', css: ['wght.css', 'wght-italic.css'] },
  { name: 'big-shoulders-display', pkg: 'big-shoulders-display', family: 'Big Shoulders Display', fallback: 'sans', css: ['wght.css'] },
  { name: 'nunito-sans', pkg: 'nunito-sans', family: 'Nunito Sans', fallback: 'sans', css: ['wght.css', 'wght-italic.css'] },
  { name: 'source-serif-4', pkg: 'source-serif-4', family: 'Source Serif 4', fallback: 'serif', css: ['wght.css', 'wght-italic.css'] },
  { name: 'jetbrains-mono', pkg: 'jetbrains-mono', family: 'JetBrains Mono', fallback: 'mono', css: ['wght.css', 'wght-italic.css'] },
];

const property = (block: string, name: string): string | undefined => new RegExp(`${name}:\\s*([^;]+);`).exec(block)?.[1]?.trim();

rmSync(filesDir, { recursive: true, force: true });
mkdirSync(filesDir, { recursive: true });

for (const source of SOURCES) {
  const dir = join(modules, source.pkg);
  const { version } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version: string };
  const faces: Record<string, string>[] = [];
  for (const css of source.css) {
    const text = readFileSync(join(dir, css), 'utf8');
    for (const match of text.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
      const block = match[1] as string;
      const url = /url\(\.\/files\/([\w-]+\.woff2)\)/.exec(block)?.[1];
      if (url === undefined) throw new Error(`${source.pkg}/${css}: a face with no WOFF2 file`);
      const subset = SUBSETS.find(name => url.startsWith(`${source.pkg}-${name}-`) && !url.startsWith(`${source.pkg}-${name}-ext-`));
      if (subset === undefined) continue;
      const bytes = readFileSync(join(dir, 'files', url));
      const hash = createHash('sha256').update(bytes).digest('hex');
      writeFileSync(join(filesDir, `${hash}.woff2`), bytes);
      const stretch = property(block, 'font-stretch');
      faces.push({
        file: hash,
        weight: property(block, 'font-weight') ?? '400',
        style: property(block, 'font-style') ?? 'normal',
        ...(stretch === undefined ? {} : { stretch }),
        unicodeRange: property(block, 'unicode-range') ?? '',
        subset,
      });
    }
  }
  if (faces.length === 0) throw new Error(`${source.pkg}: no Latin faces found`);
  const font = {
    name: source.name,
    kind: 'font',
    family: source.family,
    fallback: source.fallback,
    display: 'swap',
    licence: `SIL Open Font Licence 1.1. ${source.family}, from @fontsource-variable/${source.pkg} ${version}`,
    faces,
  };
  writeFileSync(join(assets, `${source.name}.json`), `${JSON.stringify(font, null, 2)}\n`);
}

const stored = readdirSync(filesDir).length;
console.log(`Wrote ${SOURCES.length} fonts and ${stored} files to ${assets}${existsSync(join(assets, 'material.json')) ? ' (icon sets left as they were)' : ''}.`);
