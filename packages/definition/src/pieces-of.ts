/**
 * Cuts a web definition into its pieces and hashes each (0124). The registry and `generate` both use it, so a site built
 * from a definition and the registry serving that definition name the same hashes. See pieces.ts for the pieces.
 */
import { createHash } from 'node:crypto';
import { cutPieces } from './pieces.ts';
import type { Piece } from './pieces.ts';

type Fields = Readonly<Record<string, unknown>>;

/** A plain object with its names in order. `fromEntries` keeps a name such as `__proto__` as a name of its own. */
const sorted = (_name: string, value: unknown): unknown =>
  typeof value !== 'object' || value === null || Array.isArray(value)
    ? value
    : Object.fromEntries(
        Object.keys(value)
          .sort()
          .map(name => [name, (value as Fields)[name]]),
      );

const hashOf = (value: unknown): string => createHash('sha256').update(JSON.stringify(value, sorted)).digest('hex').slice(0, 16);

/** Every piece of a web definition, by name, in the order of the names. */
export function piecesOf(web: Fields): Record<string, Piece> {
  const pieces = cutPieces(web).sort(([one], [two]) => (one < two ? -1 : one > two ? 1 : 0));
  return Object.fromEntries(pieces.map(([name, value]) => [name, { hash: hashOf(value), value }]));
}
