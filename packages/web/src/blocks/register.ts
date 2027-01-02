/**
 * The one way a coded block reaches the web target.
 *
 * A registration is a card plus the element that draws it. The card names the file that holds the element,
 * the generator writes one `register` call for each card into `registerOwnBlocks()` in `generated/web/registered.ts`, and nothing else
 * adds to this list. The product's own blocks come in this way too. There is no second, private way in.
 */
import { watchPresses } from '../press-point.ts';
import { watchInput } from '../quiet-focus.ts';
import { drawingWith } from '../defaults.ts';
import { serverNote } from '../server/site-copy.ts';
import { toText } from '../server/to-text.ts';
import { withIds } from './ids.ts';
export interface Registration {
  /** The name on the card. The element name is `ir-<name>`. */
  readonly name: string;
  /** The custom element that draws it. */
  readonly element: CustomElementConstructor;
}

const registered = new Map<string, CustomElementConstructor>();

/**
 * Every copy of this runtime on the page, by its list of registrations. A page has one. A second copy comes from importing
 * the blocks and the core from two places (issue 125): each block registers with the copy beside it, the page draws with the
 * other, and nothing draws. The list sits on the global object, so each copy can see the others.
 */
interface Copies {
  readonly lists: Set<ReadonlyMap<string, CustomElementConstructor>>;
  told: boolean;
}
const COPIES = Symbol.for('inregister.runtime.copies');
const copies = ((globalThis as Record<symbol, unknown>)[COPIES] ??= { lists: new Set(), told: false }) as Copies;
// The copy inside a release's server drawing is a second one on purpose, and a site's own atoms are drawn through it (#557).
const server = serverNote();
if (server?.loading !== true) copies.lists.add(registered);
if (server?.loading === false) {
  server.copies.add({
    registered,
    around: (definition, prefix, job) => {
      toText.now += 1;
      try {
        return withIds(() => drawingWith(definition, job), prefix);
      } finally {
        toText.now -= 1;
      }
    },
  });
}

/** The registrations of every other copy of the runtime in this process. */
export const otherRegistrations = (): ReadonlyMap<string, CustomElementConstructor>[] => [...copies.lists].filter(list => list !== registered);

/** Says once per page, in the console, that blocks registered with a second copy of the runtime, and how to fix it. */
function tellSecondCopy(name: string): void {
  if (copies.told) return;
  copies.told = true;
  console.error(
    [
      `InRegisterAi: the block "${name}" registered with a second copy of the InRegisterAi runtime. The page draws with one copy, so blocks registered with the other are never drawn.`,
      'The blocks and the core were imported from two places, such as a release in the site\'s own folder and the same release installed as a package.',
      'Fix: import both from one place. Install the release as a package and run generate again (blocks.js then imports each block by the package\'s name), or point "library" in inregister.json at the installed release\'s library folder.',
      'After an upgrade, a stale build cache is a common cause: delete .next, node_modules/.cache or node_modules/.vite and start again.',
      'See "Point library at a release in your own folder" in docs/using-in-a-site.md.',
    ].join('\n'),
  );
}

// A copy that starts after another one already has blocks: those blocks are in a list this copy never draws.
if (copies.lists.has(registered)) for (const list of copies.lists) {
  const first = list === registered ? undefined : list.keys().next().value;
  if (first !== undefined) tellSecondCopy(first);
}

/** Adds one coded block to the web target. A name can be registered once. */
export function register(registration: Registration): void {
  const { name, element } = registration;
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name)) throw new Error(`A registered name must be lower-case words joined by "-". Got ${JSON.stringify(name)}.`);
  const earlier = registered.get(name);
  if (earlier !== undefined && earlier !== element) throw new Error(`"${name}" is registered twice. Each name on the shared list has one element.`);
  registered.set(name, element);
  if (copies.lists.size > 1) tellSecondCopy(name);
}

/** Every registered block, by the name on its card. */
export function registeredBlocks(): ReadonlyMap<string, CustomElementConstructor> {
  return registered;
}

/** The element name for a coded block. */
export function blockTag(name: string): string {
  return `ir-${name}`;
}

/** Defines every registered block as a custom element, or only the one whose element name is `only`. Safe to call more than once. */
export function defineRegistered(registry: CustomElementRegistry | undefined = globalThis.customElements, only?: string): void {
  // On a server there is nothing to define them in.
  if (registry === undefined) return;
  // Before the first tap, so a window that opens on it knows a tap opened it (issue 409).
  if (typeof document !== 'undefined') {
    watchInput(document);
    watchPresses(document);
  }
  for (const [name, element] of registered) {
    if ((only === undefined || only === blockTag(name)) && registry.get(blockTag(name)) === undefined) registry.define(blockTag(name), element);
  }
}
