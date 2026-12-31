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
const CARD_NOTES: ReadonlySet<string> = new Set(['file', 'purpose', 'aliases', 'distinctFrom', 'own', 'together', 'drag', 'alsoMakes', 'madeFrom', 'builtOn', 'remakes', 'targets']);

/** Each word or local value of a card, without its own `purpose`. One level only: further in, `purpose` may be a field's name. */
const unsaid = (all: unknown, change: (value: Plain) => Plain = value => value): unknown =>
  typeof all !== 'object' || all === null
    ? all
    : each(all as Readonly<Record<string, Plain>>, one => {
        if (typeof one !== 'object' || one === null) return one;
        const { purpose: _purpose, ...rest } = one;
        return change(rest);
      });

/**
 * The parts of a card that hold text for readers inside them, and how each loses it. Any other part is left as it is. What a
 * local value starts with is data, and so is a composition: a `description` there is a field, a setting or a word.
 */
const CARD_PARTS: Readonly<Record<string, (part: unknown) => unknown>> = {
  props: undescribed,
  events: undescribed,
  text: part => unsaid(part),
  local: part => unsaid(part, value => ({ ...value, ...(value['shape'] === undefined ? {} : { shape: undescribed(value['shape']) }) })),
};

/**
 * A composition's settings are held to their shapes when a site hands one its values (`blockProblems`). An atom's are not: its
 * code reads its own settings, and the check held each use of it to the card. So an atom's shapes stay with the definition.
 */
const unread = (card: object, key: string): boolean => CARD_NOTES.has(key) || (key === 'props' && (card as { readonly kind?: unknown }).kind === 'coded');

export const cardForPages = (card: object): Plain =>
  Object.fromEntries(
    Object.entries(card)
      .filter(([key]) => !unread(card, key))
      .map(([key, value]) => [key, Object.hasOwn(CARD_PARTS, key) ? CARD_PARTS[key]!(value) : value]),
  );

/**
 * What a behaviour is, what it reads, and whether it works over what its atom holds: a server leaves a press inside such an atom
 * to the runtime (issue 524).
 */
export const behaviourForPages = (name: string, card: { readonly kind: unknown; readonly reads?: unknown; readonly items?: unknown }): Plain => ({
  name,
  kind: card.kind,
  reads: undescribed(card.reads ?? {}),
  ...(card.items === true ? { items: true } : {}),
});

/** A formatter's kind and settings. Its worked cases are for the check too. */
export const formatterForPages = ({ purpose: _purpose, cases: _cases, ...rest }: { readonly purpose?: unknown; readonly cases?: unknown }): Plain => rest;

/** A helper's shapes, and the steps of a site's own. Its worked cases are for the check, which runs them. */
export const helperForPages = ({ purpose: _purpose, cases: _cases, steps, gives, ...shapes }: { readonly purpose?: unknown; readonly cases?: unknown; readonly steps?: unknown; readonly gives?: unknown }): Plain => ({
  ...(undescribed(shapes) as Plain),
  ...(steps === undefined ? {} : { steps }),
  ...(gives === undefined ? {} : { gives }),
});

export const each = <T>(all: Readonly<Record<string, T>>, change: (value: T, name: string) => Plain): Record<string, Plain> => Object.fromEntries(Object.entries(all).map(([name, value]) => [name, change(value, name)]));
