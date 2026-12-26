/**
 * Cuts a web definition into its pieces and hashes each (0124). The registry and `generate` both use it, so a site built
 * from a definition and the registry serving that definition name the same hashes. See pieces.ts for the pieces.
 */
import { createHash } from 'node:crypto';
import { PIECE_FIELDS } from './pieces.ts';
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

const fieldsOf = (value: unknown): [string, unknown][] => Object.entries((value ?? {}) as Fields);

/** Every piece of a web definition, by name, in the order of the names. `note`, `index` and `fixed` are part of none. */
export function piecesOf(web: Fields): Record<string, Piece> {
  const pieces: [string, unknown][] = [];
  const atoms: [string, unknown][] = [];
  for (const [name, card] of fieldsOf(web['entries'])) {
    const level = (card as { level?: unknown }).level;
    if (level === 'block' || level === 'page') pieces.push([`${level}:${name}`, card]);
    else atoms.push([name, card]);
  }
  pieces.push(['atoms', { entries: Object.fromEntries(atoms), ...(web['behaviours'] === undefined ? {} : { behaviours: web['behaviours'] }) }]);
  for (const [language, words] of fieldsOf(web['words'])) pieces.push([`words:${language}`, words]);
  for (const [key, languages] of fieldsOf(web['content'])) for (const [language, content] of fieldsOf(languages)) pieces.push([`content:${key}:${language}`, content]);
  for (const [name, fields] of Object.entries(PIECE_FIELDS)) pieces.push([name, Object.fromEntries(fields.filter(field => web[field] !== undefined).map(field => [field, web[field]]))]);
  pieces.sort(([one], [two]) => (one < two ? -1 : one > two ? 1 : 0));
  return Object.fromEntries(pieces.map(([name, value]) => [name, { hash: hashOf(value), value }]));
}
