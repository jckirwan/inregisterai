import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Definition } from '@inregister/definition';

/**
 * The site's own mixes of three or more settings, drawn while it is built (0221). The release's list of which settings each
 * class needs is read off drawings that hold every pair of settings. A third at once may not have been drawn, so each such mix
 * the site gives an atom is drawn here, and every class it writes is kept.
 */

type Plain = Record<string, unknown>;
const isPlain = (value: unknown): value is Plain => typeof value === 'object' && value !== null && !Array.isArray(value);

/** One atom with one set of settings, as a composition places it. */
export interface SettingsMix {
  readonly use: string;
  readonly props: Plain;
  readonly text: Plain;
}

export interface SiteMixes {
  readonly mixes: readonly SettingsMix[];
  /** Atoms with a mix whose values cannot all be said here. Each keeps every class it may write. */
  readonly whole: ReadonlySet<string>;
}

/** The most drawings one use may come to, and one build. Past either, the atom keeps every class. */
const MOST_FOR_A_USE = 256;
const MOST = 3000;
const SOME = 'Word';

/** Read from data, by any of the forms a composition has for that. */
const bound = (value: unknown): boolean =>
  Array.isArray(value) ? value.some(bound) : isPlain(value) && Object.entries(value).some(([key, inner]) => (key.startsWith('$') && key !== '$word') || bound(inner));

/** What a setting may be when it is read from data, or undefined where that cannot be listed. Left out is one of them. */
function valuesOf(shape: Plain): unknown[] | undefined {
  if (Array.isArray(shape['enum'])) return [undefined, ...shape['enum']];
  if (shape['type'] === 'boolean') return [undefined, true];
  // A word or an address says nothing about the classes, only that it is there.
  if (shape['type'] === 'string' && shape['scale'] === undefined) return [undefined, SOME];
  return undefined;
}

export function siteMixes(definition: Definition, bundle: Plain): SiteMixes {
  const variants = (bundle['variants'] ?? {}) as Record<string, Record<string, Plain>>;
  const mixes = new Map<string, SettingsMix>();
  const whole = new Set<string>();
  const one = (node: Plain, use: string): void => {
    const card = definition.entries[use] as { kind?: string; props?: { properties?: Record<string, Plain> }; text?: Plain } | undefined;
    if (card?.kind !== 'coded' || !definition.locked.includes(use)) return;
    const shapes = card.props?.properties ?? {};
    const props = node['props'] ?? {};
    const text = node['text'] ?? {};
    if (!isPlain(props) || !isPlain(text) || Object.keys(props).some(key => key.startsWith('$'))) return void whole.add(use);
    const own = variants[use] ?? {};
    const { variant, ...given } = props;
    // What a use says wins over what its variant says. A variant read from data may be any, or none.
    const looks: Plain[] = variant === undefined ? [{}] : typeof variant === 'string' ? [own[variant] ?? {}] : [{}, ...Object.values(own)];
    // A setting a behaviour of this use names may be changed on the page.
    const named = new Set((JSON.stringify(node['behaviours'] ?? null).match(/[a-z]+/g) ?? []).filter(name => name in shapes));
    for (const look of looks) {
      const settings: Plain = { ...look, ...given };
      const axes: [boolean, string, unknown[]][] = [];
      let open = true;
      for (const [words, from] of [[false, settings], [true, text]] as const) {
        const names = new Set([...Object.keys(from), ...(words ? [] : Object.keys(shapes).filter(name => named.has(name)))]);
        for (const name of names) {
          const value = from[name];
          const values = words
            ? bound(value) ? [undefined, SOME] : [SOME]
            : named.has(name) || bound(value)
              ? valuesOf(shapes[name] ?? {})
              : [isPlain(value) && '$word' in value ? SOME : value === false ? undefined : value];
          // One that cannot be listed still counts towards three.
          if (values === undefined) open = false;
          axes.push([words, name, values ?? [SOME]]);
        }
      }
      // Fewer than three at once is every one the list was drawn with.
      if (axes.filter(([, , values]) => values.some(value => value !== undefined)).length < 3) continue;
      if (!open || axes.reduce((all, [, , values]) => all * values.length, 1) > MOST_FOR_A_USE) {
        whole.add(use);
        continue;
      }
      let rows: [Plain, Plain][] = [[{}, {}]];
      for (const [words, name, values] of axes) {
        rows = rows.flatMap(([p, t]) => values.map((value): [Plain, Plain] => (value === undefined ? [p, t] : words ? [p, { ...t, [name]: value }] : [{ ...p, [name]: value }, t])));
      }
      for (const [p, t] of rows) {
        if (Object.keys(p).length + Object.keys(t).length < 3) continue;
        const key = JSON.stringify([use, Object.entries(p).sort(), Object.keys(t).sort()]);
        if (mixes.has(key)) continue;
        if (mixes.size >= MOST) whole.add(use);
        else mixes.set(key, { use, props: p, text: t });
      }
    }
  };
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!isPlain(value)) return;
    if (typeof value['use'] === 'string') one(value, value['use']);
    Object.values(value).forEach(walk);
  };
  walk(bundle['entries']);
  return { mixes: [...mixes.values()], whole };
}

/** Run on its own: draws each mix with the release's server drawer and says which classes each wrote. */
const DRAW = `
const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const { server, definition, mixes } = JSON.parse(Buffer.concat(chunks).toString());
console.log = console.warn = console.error = () => {};
const { renderBlockToHtml } = await import(server);
const classes = new Set();
const failed = new Set();
const inside = definition.entries.text === undefined ? [] : [{ use: 'text', text: { text: 'Word' } }];
for (const { use, props, text } of mixes) {
  const slots = Object.fromEntries((definition.entries[use]?.slots ?? []).map(slot => [slot, inside]));
  definition.entries['zq-probe'] = { name: 'zq-probe', level: 'block', kind: 'composition', composition: [{ use, props, text, slots }] };
  try {
    const html = renderBlockToHtml({ definition, block: 'zq-probe', id: 'zq', language: definition.manifest.defaultLanguage });
    if (!html.includes('<ir-' + use)) failed.add(use);
    for (const [, written] of html.matchAll(/ class="([^"]*)"/g)) {
      for (const one of written.replace(/&(amp|lt|gt|quot|#39);/g, (_, entity) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[entity]).split(/\\s+/)) if (one.startsWith('ir:')) classes.add(one);
    }
  } catch {
    failed.add(use);
  }
}
process.stdout.write(JSON.stringify({ classes: [...classes], failed: [...failed] }), () => process.exit(0));
`;

/**
 * The server drawer that ships beside this file, where it is of the release the site's library is built from. It is code that
 * gets run, so it is found from where this one is and from nothing a definition, its manifest or a site's folder says.
 */
function ownDrawer(version: string | undefined): string | undefined {
  try {
    const server = new URL('./web/server.js', import.meta.url);
    const own = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version?: unknown };
    return version !== undefined && own.version === version && existsSync(new URL(server)) ? server.href : undefined;
  } catch {
    return undefined;
  }
}

/** What the drawing process needs to start, and nothing of what this one holds, such as a key. */
const childEnv = (): Record<string, string> => (process.env['SystemRoot'] === undefined ? {} : { SystemRoot: process.env['SystemRoot'] });

const words = (value: unknown): value is string[] => Array.isArray(value) && value.every(one => typeof one === 'string');

/**
 * The classes the site's mixes write, and the atoms that keep all of theirs because a mix could not be drawn. `version` is the
 * release the site's library is built from.
 */
export function drawMixes(version: string | undefined, whole: Plain, mixes: SiteMixes): { classes: string[]; whole: ReadonlySet<string> } {
  const all = (): { classes: string[]; whole: Set<string> } => ({ classes: [], whole: new Set([...mixes.whole, ...mixes.mixes.map(mix => mix.use)]) });
  if (mixes.mixes.length === 0) return { classes: [], whole: mixes.whole };
  const server = ownDrawer(version);
  if (server === undefined) return all();
  // An empty folder of its own, so that no settings file of a runtime is picked up from where the build stands.
  const cwd = mkdtempSync(join(tmpdir(), 'inregister-draw-'));
  try {
    const module = process.versions?.['bun'] === undefined ? ['--input-type=module'] : [];
    const ran = spawnSync(process.execPath, [...module, '-e', DRAW], { input: JSON.stringify({ server, definition: whole, mixes: mixes.mixes }), cwd, env: childEnv(), maxBuffer: 16 * 1024 * 1024, timeout: 60_000 });
    if (ran.status !== 0) return all();
    const drawn = JSON.parse(ran.stdout.toString()) as { classes?: unknown; failed?: unknown };
    if (!words(drawn.classes) || !words(drawn.failed)) return all();
    return { classes: drawn.classes, whole: new Set([...mixes.whole, ...drawn.failed]) };
  } catch {
    return all();
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
