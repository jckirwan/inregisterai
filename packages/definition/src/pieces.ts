/**
 * The pieces of a web definition, as `/live` sends them (0124): their names, their shapes, and how to put them back
 * together. This file has no import from the machine, so a browser can use it. `piecesOf` (in pieces-of.ts) cuts a web
 * definition into pieces and hashes each, for the registry and `generate`. A browser never hashes: it cuts what it was
 * built with by the same `cutPieces`, and takes the hashes from the `index` it was built with.
 *
 *   atoms                        { entries: the atom cards, behaviours }
 *   block:<name>                 one block's card
 *   page:<name>                  one page's card
 *   words:<language>             the shared words of one language
 *   content:<key>:<language>     the content of one key in one language
 *   library                      { manifest, helpers, formatters, variants }
 *   assets                       { icons, fonts, images }
 *   app                          { contract, plan }
 *
 * A field the web definition leaves out, its piece leaves out too.
 */

/** The live key that lists every piece with its hash. */
export const INDEX_KEY = 'index';
/** What a piece's live key starts with. */
export const PIECE_PREFIX = 'def:';
/** The live key of one piece, such as `def:block:dialog`. */
export const pieceKey = (name: string): string => `${PIECE_PREFIX}${name}`;

/**
 * The brands' stylesheet in parts (record 0135). `brands:index` lists the parts in the order of the cascade, each with its
 * hash, as `{ "parts": [["head", "<hash>"], ["brand:a", "<hash>"], ...] }`. `brands:part:<name>` holds one, as
 * `{ "hash": "<hash>", "value": "<css>" }`. The parts joined with a new line are what the key `brands` holds.
 */
export const BRANDS_INDEX_KEY = 'brands:index';
/** What the live key of one part of the brands' stylesheet starts with. */
export const BRAND_PART_PREFIX = 'brands:part:';

/** The value of a `def:<name>` key, as JSON. */
export interface Piece {
  /** SHA-256 of `value` with its names sorted, cut to 16 hex characters. */
  readonly hash: string;
  readonly value: unknown;
}

/** The value of the `index` key, as JSON. `definition.json` carries the same as `index`, with no salt. */
export interface PieceIndex {
  /** The registry's salt for entry hashes, the one `plan` carries. */
  readonly salt?: string;
  /** pieces[name] is that piece's hash. */
  readonly pieces: Readonly<Record<string, string>>;
}

/** The fields of the web definition each shared piece holds. */
export const PIECE_FIELDS = {
  library: ['manifest', 'helpers', 'formatters', 'variants'],
  assets: ['icons', 'fonts', 'images'],
  app: ['contract', 'plan'],
} as const;

type Fields = Readonly<Record<string, unknown>>;

/**
 * Puts a web definition back together from the values of its pieces, by piece name. It gives what it is given: whether
 * every piece of an index is there is for the caller to see first. Names come from writers, so each one is made a name of
 * the object's own, `__proto__` too.
 */
export function assemble(pieces: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const entries: [string, unknown][] = [];
  const words: [string, unknown][] = [];
  const content = new Map<string, [string, unknown][]>();
  const rest: [string, unknown][] = [];
  for (const [name, value] of Object.entries(pieces)) {
    const at = name.indexOf(':');
    const kind = at === -1 ? name : name.slice(0, at);
    const of = name.slice(at + 1);
    if (kind === 'atoms') {
      const atoms = value as { entries: Fields; behaviours?: unknown };
      entries.push(...Object.entries(atoms.entries));
      if (atoms.behaviours !== undefined) rest.push(['behaviours', atoms.behaviours]);
    } else if (kind === 'block' || kind === 'page') entries.push([of, value]);
    else if (kind === 'words') words.push([of, value]);
    else if (kind === 'content') {
      // A language has no colon, so the last one ends the key.
      const cut = of.lastIndexOf(':');
      const key = of.slice(0, cut);
      const languages = content.get(key) ?? [];
      languages.push([of.slice(cut + 1), value]);
      content.set(key, languages);
    } else if (Object.hasOwn(PIECE_FIELDS, kind)) rest.push(...Object.entries(value as Fields));
  }
  return Object.fromEntries([
    ...rest,
    ['entries', Object.fromEntries(entries)],
    ['words', Object.fromEntries(words)],
    ['content', Object.fromEntries([...content].map(([key, languages]) => [key, Object.fromEntries(languages)]))],
  ]);
}

const fieldsOf = (value: unknown): [string, unknown][] => Object.entries((value ?? {}) as Fields);

/** The value of every piece of a web definition, by piece name. `note`, `index` and `fixed` are part of none. */
export function cutPieces(web: Fields): [string, unknown][] {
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
  return pieces;
}
