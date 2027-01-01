/**
 * A whole first brand. A site's token files give a few settings, and a release's blocks read about a hundred. The rest come
 * from a starter: one of the sample brands, as the release carries it, the one whose page is nearest the site's. The check is
 * then the judge: a value it refuses is moved until it passes, a starter value before one of the site's, and every move is
 * said beside the setting.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { check } from '../../check/src/index.ts';
import type { Problem } from '../../check/src/problem.ts';
import { contrastOfColours, loadDefinition, parseColour, parseTokens, resolveToken } from '../../definition/src/index.ts';
import { plainPath, raiseColour } from './mui-theme.ts';

export interface Starter {
  /** The sample brand it is. */
  readonly id: string;
  readonly tokens: Readonly<Record<string, string>>;
}

/** A value the check refused, and what it became. `site` says it was one of the site's own. */
export interface Moved {
  readonly setting: string;
  readonly was: string;
  readonly now: string;
  readonly why: string;
  readonly site: boolean;
}

const lightness = (value: string | undefined): number => {
  const colour = parseColour(value ?? '');
  return colour === undefined ? 1 : contrastOfColours(colour, { rgb: [0, 0, 0], alpha: 1 });
};

/** The release's starter whose page colour is nearest the site's, so a dark site starts dark. Undefined for a release with none. */
export function readStarter(library: string, surface: string | undefined): Starter | undefined {
  const folder = join(library, 'starter');
  if (!existsSync(folder)) return undefined;
  const all = readdirSync(folder)
    .filter(file => file.endsWith('.css'))
    .sort()
    .map(file => ({ id: file.slice(0, -4), tokens: parseTokens(readFileSync(join(folder, file), 'utf8')).tokens }));
  const want = lightness(surface ?? '#ffffff');
  const page = (one: Starter): number => lightness(resolveToken('--color-surface', one.tokens, {}));
  return all.sort((a, b) => Math.abs(page(a) - want) - Math.abs(page(b) - want))[0];
}

/** What the starter gives: every setting it has that the site did not give. */
export function starterSettings(starter: Starter, given: ReadonlySet<string>): [string, string][] {
  return Object.entries(starter.tokens)
    .filter(([name]) => !given.has(name))
    .map(([name, value]) => {
      // A hover colour of the sample's would not suit the site's own action colour, so it is worked out from that one.
      if (name === '--color-action-hover' && given.has('--color-action')) return [name, 'color-mix(in srgb, var(--color-action) 85%, #000000)'];
      return [name, value];
    });
}

const PAIR = /: (--[\w-]+) on (--[\w-]+)$/;
const ONE = /: (--[\w-]+)$/;
const LEAST = /least allowed is (\d+(?:\.\d+)?)/;

/** A colour that reads at `ratio` on `under`: the one there moved as little as will do, or else black or white. */
function readable(current: string, under: string, ratio: number): string | undefined {
  const colour = parseColour(current);
  const behind = parseColour(under);
  if (colour === undefined || behind === undefined) return undefined;
  return raiseColour(colour, behind, ratio) ?? ['#000000', '#ffffff'].find(one => contrastOfColours(parseColour(one)!, behind) >= ratio);
}

/** Rewrites one setting's line, with why beside it. */
function set(brand: string, setting: string, value: string, why: string): string {
  const line = new RegExp(`^${setting}: [^;\\n]*;[^\\n]*$`, 'm');
  return brand.replace(line, () => `${setting}: ${value}; /* ${plainPath(why)} */`);
}

/** The order two sides of a pair give way in: a starter value before one of the site's, and the words before what they are on. */
const rank = (side: string, on: string, site: ReadonlySet<string>): number => (site.has(side) ? 2 : 0) + (side === on ? 1 : 0);

/** The pairs every other one is read from come first: the plain colours, on the page. */
const early = (problem: Problem): number => (/: --color-[\w-]+ on --color-surface$/.test(problem.where) ? 0 : /: --color-/.test(problem.where) ? 1 : 2);

/**
 * Moves what the check refuses in the draft brand until it passes, or until nothing more can be moved. One value at a time,
 * with the check asked again after each. A fill that a site's colour paints keeps that colour when the colour has to move to be
 * read as words, so a pale button stays pale and its words change.
 */
export function holdToTheCheck(out: string, starter: Starter, site: ReadonlySet<string>): Moved[] {
  const file = join(out, 'brands', 'draft.css');
  const moved = new Map<string, Moved>();
  /** Each pair is moved once for each side, so two pairs that pull apart cannot go round for ever. */
  const tried = new Set<string>();
  for (let round = 0; round < 200; round++) {
    const definition = loadDefinition(out);
    const problems = check(definition)
      .filter(p => p.severity === 'error' && p.where.startsWith('brands/draft.css'))
      .sort((a, b) => early(a) - early(b));
    if (problems.length === 0) break;
    const tokens = definition.brands['draft'] ?? {};
    const value = (name: string): string | undefined => resolveToken(name, tokens, definition.sharedTokens);
    let brand = readFileSync(file, 'utf8');
    const move = (setting: string, now: string, why: string): void => {
      const was = moved.get(setting)?.was ?? tokens[setting] ?? '';
      moved.set(setting, { setting, was, now, why, site: site.has(setting) });
      brand = set(brand, setting, now, `${site.has(setting) ? "the site's value" : "the starter's value"} was ${was}: ${why}`);
    };
    let done = false;
    for (const problem of problems) {
      const pair = PAIR.exec(problem.where);
      const least = Number(LEAST.exec(problem.message)?.[1]);
      // A readability floor names a pair and the least contrast it may have.
      if (pair !== null && least > 0) {
        const [, text, on] = pair as unknown as [string, string, string];
        // A watermark is drawn under the words, so it gives way before they do: a site's quiet words keep their colour, and
        // its watermark is a fainter share of its text colour.
        const share = on === '--watermark-ink' && !site.has(on) ? Number(/ (\d+)%, transparent\)$/.exec(value(on) ?? '')?.[1]) : 0;
        const now = share - 1;
        if (share > 0 && now >= 0) {
          const ink = `color-mix(in srgb, var(--color-text) ${now}%, transparent)`;
          const why = `${text} must read at ${least} to 1 over a watermark`;
          moved.set(on, { setting: on, was: moved.get(on)?.was ?? '', now: ink, why, site: false });
          // A setting at its default has no line in the brand yet.
          brand = new RegExp(`^${on}:`, 'm').test(brand) ? set(brand, on, ink, why) : `${brand.replace(/\s*$/, '')}\n${on}: ${ink}; /* ${why} */\n`;
          done = true;
          break;
        }
        // The page's own colour never gives way, since every other colour is read against it. Nor does a setting the brand
        // does not set itself: it follows others, and moves when they do.
        const sides = [text, on].filter(side => side !== '--color-surface' && Object.hasOwn(tokens, side));
        for (const side of sides.sort((a, b) => rank(a, on, site) - rank(b, on, site))) {
          const key = `${side} ${text} ${on} ${least}`;
          const other = side === text ? on : text;
          const now = tried.has(key) ? undefined : readable(value(side) ?? '', value(other) ?? '', least);
          if (now === undefined) continue;
          tried.add(key);
          if (site.has(side))
            for (const [name, held] of Object.entries(tokens))
              if (!site.has(name) && name.endsWith('-surface') && held === `var(${side})`) move(name, value(side)!, `the fill keeps the site's ${side} as it was`);
          move(side, now, `it must read at ${least} to 1 against ${other}`);
          done = true;
          break;
        }
      } else {
        const setting = ONE.exec(problem.where)?.[1];
        const fallback = setting === undefined ? undefined : starter.tokens[setting];
        if (setting !== undefined && fallback !== undefined && tokens[setting] !== fallback && !moved.has(setting)) {
          move(setting, fallback, `the check refused it (${problem.code}), so the starter's value stands in`);
          done = true;
        }
      }
      if (done) break;
    }
    if (!done) break;
    writeFileSync(file, brand);
  }
  return [...moved.values()].filter(one => !one.why.startsWith('the fill keeps'));
}
