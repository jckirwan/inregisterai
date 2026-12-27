/**
 * What a page needs of each card, and nothing else (record 0143). A card also says what it is for: its purpose, its other
 * names, what each setting means, worked cases. The check, `find`, `get`, the shared list and the reference read that from
 * the definition itself. A page reads none of it, so neither `web/definition.json` nor the live keys carry it.
 *
 * `webBundle` is the one place that calls these. So a build and the registry it follows cut the same pieces and name the
 * same hashes (0124), and a card's text can change without reaching a visitor.
 */

type Plain = Readonly<Record<string, unknown>>;

/** A schema, or a map of them, without the sentences that say what it is for. A property named `description` is kept. */
function undescribed(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(undescribed);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, inner]) => !(key === 'description' && typeof inner === 'string'))
      .map(([key, inner]) => [key, undescribed(inner)]),
  );
}

/** What a card says for people and tools. */
const CARD_NOTES: ReadonlySet<string> = new Set(['file', 'purpose', 'aliases', 'distinctFrom', 'together', 'drag', 'alsoMakes', 'madeFrom', 'builtOn', 'remakes', 'targets']);
/** The parts of a card that are schemas. Its composition is not one: a `description` there is a setting or a word. */
const CARD_SCHEMAS: ReadonlySet<string> = new Set(['props', 'text', 'events', 'local']);

export const cardForPages = (card: object): Plain =>
  Object.fromEntries(
    Object.entries(card)
      .filter(([key]) => !CARD_NOTES.has(key))
      .map(([key, value]) => [key, CARD_SCHEMAS.has(key) ? undescribed(value) : value]),
  );

/** What a behaviour is, and what it reads. */
export const behaviourForPages = (name: string, card: { readonly kind: unknown; readonly reads?: unknown }): Plain => ({ name, kind: card.kind, reads: undescribed(card.reads ?? {}) });

/** A formatter's kind and settings. Its worked cases are for the check too. */
export const formatterForPages = ({ purpose: _purpose, cases: _cases, ...rest }: { readonly purpose?: unknown; readonly cases?: unknown }): Plain => rest;

/** A helper's shapes, and the steps of a site's own. Its worked cases are for the check, which runs them. */
export const helperForPages = ({ purpose: _purpose, cases: _cases, steps, gives, ...shapes }: { readonly purpose?: unknown; readonly cases?: unknown; readonly steps?: unknown; readonly gives?: unknown }): Plain => ({
  ...(undescribed(shapes) as Plain),
  ...(steps === undefined ? {} : { steps }),
  ...(gives === undefined ? {} : { gives }),
});

export const each = <T>(all: Readonly<Record<string, T>>, change: (value: T, name: string) => Plain): Record<string, Plain> => Object.fromEntries(Object.entries(all).map(([name, value]) => [name, change(value, name)]));
