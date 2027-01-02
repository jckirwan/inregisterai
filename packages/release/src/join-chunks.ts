/**
 * Joins the chunks that `web/core.js` always loads into one file (0282).
 *
 * The bundler cuts shared code into many small chunks. A site with no bundler asks for each on its own, and forty small files take
 * longer than one of the same size. Every page loads `core.js`, so a page loads nothing more for having them in one.
 */
import { readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { Glob } from 'bun';

const CHUNK = /(["'])((?:\.\.?\/)+(?:chunks\/)?[\w$-]+\.js)\1/g;

/** What each file imports when it loads, as paths from the folder. A part loaded on first use is not one of them. */
function importsOf(folder: string, files: Iterable<string>): Map<string, string[]> {
  const reader = new Bun.Transpiler({ loader: 'js' });
  return new Map([...files].map(file => {
    const found = reader.scanImports(readFileSync(join(folder, file), 'utf8')).filter(one => one.kind === 'import-statement' && one.path.startsWith('.'));
    return [file, found.map(one => join(dirname(file), one.path))];
  }));
}

/** A file and all it loads, each after what it needs itself. */
function loadedWith(file: string, imports: ReadonlyMap<string, string[]>, seen = new Set<string>(), order: string[] = []): string[] {
  if (seen.has(file)) return order;
  seen.add(file);
  for (const needed of imports.get(file) ?? []) loadedWith(needed, imports, seen, order);
  order.push(file);
  return order;
}

/** @param apart Files that must load with no browser, or without the core: what they load stays as it is. */
export async function joinCoreChunks(at: string, apart: (file: string) => boolean): Promise<void> {
  // The bundler names an importer by its real path, and a folder for temporary files is often behind a link.
  const folder = realpathSync(at);
  const files = [...new Glob('**/*.js').scanSync(folder)].sort();
  const imports = importsOf(folder, files);
  const kept = new Set(files.filter(apart).flatMap(file => loadedWith(file, imports)));
  const joined = loadedWith('core.js', imports).filter(file => file.startsWith('chunks/') && !kept.has(file));
  if (joined.length < 2) return;

  const inside = new Set(joined.map(file => join(folder, file)));
  const entry = join(folder, 'chunks', 'joined.js');
  writeFileSync(entry, joined.map(file => `export * from './${relative('chunks', file)}';`).join('\n'));
  const built = await Bun.build({
    entrypoints: [entry],
    target: 'browser',
    format: 'esm',
    minify: true,
    define: { 'process.env.NODE_ENV': 'process.env.NODE_ENV' },
    plugins: [{
      name: 'only the joined chunks',
      setup(build) {
        // Any other file stays a file of its own, by the same path: the joined one stands in the same folder.
        build.onResolve({ filter: /.*/ }, args => (args.importer === '' || inside.has(join(dirname(args.importer), args.path)) ? undefined : { path: args.path, external: true }));
      },
    }],
  });
  if (!built.success) throw new AggregateError(built.logs, 'The chunks of the core did not join.');
  const text = await built.outputs[0]!.text();
  const name = `chunks/core-${Bun.hash(text).toString(36).slice(0, 8)}.js`;
  const gone = new Set(joined);
  const repoint = (file: string, source: string): string => source.replace(CHUNK, (whole, quote: string, path: string) => {
    if (!gone.has(join(dirname(file), path))) return whole;
    const to = relative(dirname(file), name);
    return `${quote}${to.startsWith('.') ? to : `./${to}`}${quote}`;
  });
  for (const file of files) if (!gone.has(file)) writeFileSync(join(folder, file), repoint(file, readFileSync(join(folder, file), 'utf8')));
  for (const file of [entry, ...inside]) rmSync(file);
  writeFileSync(join(folder, name), text);
}

/** Stops a release whose files load each other: one of them would read a class before it is made, and nothing would be drawn. */
export function refuseCircles(folder: string): void {
  const imports = importsOf(folder, [...new Glob('**/*.js').scanSync(folder)].sort());
  const done = new Set<string>();
  const walk = (file: string, way: readonly string[]): void => {
    if (way.includes(file)) throw new Error(`No release was made: these files load each other: ${[...way.slice(way.indexOf(file)), file].join(' -> ')}`);
    if (done.has(file)) return;
    for (const needed of imports.get(file) ?? []) walk(needed, [...way, file]);
    done.add(file);
  };
  for (const file of imports.keys()) walk(file, []);
}
