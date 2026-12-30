/**
 * What a fetched file must be before `bun run parity` uses it. The shadcn/ui registry hands out code with no version, so
 * `kit/shadcn.json` pins each answer by its hash. Anything else is refused before it is parsed, written or drawn.
 */
import { createHash } from 'node:crypto';

export type Hashes = Readonly<Record<string, string>>;

export const hashOf = (body: string | Uint8Array): string => createHash('sha256').update(body).digest('hex');

/** The answer to `path`, once it is known to be the pinned one. An answer nobody pinned is refused as well. */
export function verified(path: string, body: string, hashes: Hashes): string {
  const pinned = Object.hasOwn(hashes, path) ? hashes[path] : undefined;
  if (pinned === undefined) throw new Error(`"${path}" is not pinned in tools/parity/kit/shadcn.json, so it is not used. Read what it holds, then pin it with: bun run parity --pin`);
  if (hashOf(body) !== pinned) throw new Error(`"${path}" is not the file that was pinned, so it is not used. shadcn/ui has changed it since. Read what changed, then pin it and measure again with: bun run parity --pin`);
  return body;
}

const NAME = /^[a-z][a-z0-9-]*$/;
/** A number with a unit, a hex colour, or one colour function of plain numbers. Nothing that could end the declaration. */
const VALUE = /^(?:-?\d*\.?\d+(?:rem|px|em|%)?|#[0-9a-fA-F]{3,8}|(?:oklch|oklab|rgb|rgba|hsl|hsla)\([0-9a-z.,%/ -]+\))$/;

/** The theme's values as CSS declarations. A name or a value that is not plainly one is refused, never cleaned. */
export function declarations(colours: Readonly<Record<string, unknown>>): string {
  return Object.entries(colours).map(([name, value]) => {
    if (!NAME.test(name)) throw new Error(`The theme has a name that is not a plain one: ${JSON.stringify(name)}.`);
    if (typeof value !== 'string' || !VALUE.test(value)) throw new Error(`The theme's "${name}" is not a plain colour or length: ${JSON.stringify(value)}.`);
    return `--${name}: ${value};`;
  }).join(' ');
}
