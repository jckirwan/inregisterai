/**
 * The one way a coded block reaches the web target.
 *
 * A registration is a card plus the element that draws it. The card names the file that holds the element,
 * the generator writes one `register` call for each card into `registerOwnBlocks()` in `generated/web/registered.ts`, and nothing else
 * adds to this list. The product's own blocks come in this way too. There is no second, private way in.
 */
export interface Registration {
  /** The name on the card. The element name is `ir-<name>`. */
  readonly name: string;
  /** The custom element that draws it. */
  readonly element: CustomElementConstructor;
}

const registered = new Map<string, CustomElementConstructor>();

/** Adds one coded block to the web target. A name can be registered once. */
export function register(registration: Registration): void {
  const { name, element } = registration;
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name)) throw new Error(`A registered name must be lower-case words joined by "-". Got ${JSON.stringify(name)}.`);
  const earlier = registered.get(name);
  if (earlier !== undefined && earlier !== element) throw new Error(`"${name}" is registered twice. Each name on the shared list has one element.`);
  registered.set(name, element);
}

/** Every registered block, by the name on its card. */
export function registeredBlocks(): ReadonlyMap<string, CustomElementConstructor> {
  return registered;
}

/** The element name for a coded block. */
export function blockTag(name: string): string {
  return `ir-${name}`;
}

/** Defines every registered block as a custom element. Safe to call more than once. */
export function defineRegistered(registry: CustomElementRegistry = customElements): void {
  for (const [name, element] of registered) {
    if (registry.get(blockTag(name)) === undefined) registry.define(blockTag(name), element);
  }
}
