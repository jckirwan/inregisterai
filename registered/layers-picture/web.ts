// A company would import this from the product's package ("@inregister/web/block"). This folder sits beside the product in one repository, so it reaches the same file by path.
import { IrBlock, reflect } from '../../packages/web/src/blocks/base.ts';

function box(classes: string, text = ''): HTMLSpanElement {
  const made = document.createElement('span');
  made.className = classes;
  if (text !== '') made.textContent = text;
  return made;
}

/**
 * Motion runs only for a person who has not asked for less. Everything it moves is decoration: the words never move.
 * Each class is written out in full, so the stylesheet build can find it. All four share one loop length.
 */
const MOVES = {
  'ir-flow-in': 'ir:motion-safe:[animation:ir-flow-in_5.6s_linear_infinite]',
  'ir-flow-out': 'ir:motion-safe:[animation:ir-flow-out_5.6s_linear_infinite]',
  'ir-flow-hub': 'ir:motion-safe:[animation:ir-flow-hub_5.6s_linear_infinite]',
  'ir-flow-arrive': 'ir:motion-safe:[animation:ir-flow-arrive_5.6s_linear_infinite]',
} as const;
const move = (name: keyof typeof MOVES): string => MOVES[name];

const LINE = 'ir:bg-ir-ink/60';
const DOT = 'ir:absolute ir:top-1/2 ir:left-0 ir:size-2.5 ir:-translate-x-1/2 ir:-translate-y-1/2 ir:rounded-full ir:bg-ir-mark-surface';
const LATER = 'ir:border-[length:var(--rule-width)] ir:border-dashed ir:border-ir-ink/60 ir:text-ir-muted';
const CHIP = 'ir:inline-block ir:px-ir-2 ir:py-ir-1 ir:font-ir-body ir:text-ir-size-small';
const LISTEN = `ir:block ir:bg-ir-mark-surface ir:px-ir-3 ir:py-ir-2 ir:font-ir-body ir:text-ir-size-small ir:text-ir-mark-ink ${move('ir-flow-arrive')}`;

/** What comes with the product: a plain edge. A registry your company fills: filled with ink. */
const PART = 'ir:border-[length:var(--rule-width)] ir:border-ir-ink/60 ir:text-ir-ink';
const REGISTRY = 'ir:bg-ir-ink ir:text-ir-surface';

/** A box in the picture: where its name sits in the `words` list, and whether all of it is built. `false` is partly built, and drawn dashed. */
type Box = readonly [number, boolean];

/**
 * Each layer, in the order record 0003 gives, with the fourth from record 0054 below: where its name, what it answers,
 * the parts of its base, its registries and what it listens for sit in the `words` list. A box marked `false`
 * works, with more of it decided and still to build, and is drawn with a dashed edge. The status follows the gap map in docs/architecture.md.
 */
const LAYERS: readonly { readonly name: number; readonly base: number; readonly parts: readonly Box[]; readonly registries: readonly Box[]; readonly listens: number }[] = [
  { name: 0, base: 1, parts: [[2, true], [3, true], [44, true], [45, true], [4, true], [5, true], [6, false], [7, false], [8, true]], registries: [], listens: 9 },
  { name: 10, base: 11, parts: [[12, true], [13, false]], registries: [[14, true], [15, true]], listens: 16 },
  { name: 17, base: 18, parts: [[19, true], [20, true]], registries: [[21, true], [22, true], [23, true]], listens: 24 },
  { name: 25, base: 26, parts: [[27, true], [28, true], [29, false]], registries: [[30, true]], listens: 31 },
];

/** Everyone who can subscribe. `false` is partly built. */
const SUBSCRIBERS: readonly Box[] = [
  [38, true],
  [39, true],
  [40, true],
  [41, true],
  [42, true],
  [43, true],
];

/** A short line with a dot that travels along it, left to right, at one point in the loop. */
function wire(classes: string, travel: 'ir-flow-in' | 'ir-flow-out'): HTMLSpanElement {
  const line = box(`ir:relative ir:block ir:h-[calc(var(--rule-width)*2)] ${LINE} ${classes}`);
  // The box that travels is as wide as the line, so a move of 100% of itself takes the dot from one end to the other.
  const carrier = box(`ir:absolute ir:inset-0 ir:opacity-0 ${move(travel)}`);
  carrier.append(box(DOT));
  line.append(carrier);
  return line;
}

/** A line that joins a column of rows at their middles: from the middle of the first row to the middle of the last. */
function bus(side: 'end' | 'start', rows: number): HTMLSpanElement {
  const made = box(`ir:absolute ir:hidden ir:w-[calc(var(--rule-width)*2)] ${LINE} ir:@4xl:block ${side === 'end' ? 'ir:end-0' : 'ir:start-0'}`);
  const inset = `${50 / rows}%`;
  made.style.top = inset;
  made.style.bottom = inset;
  return made;
}

/** A short upright line, for the narrow layout, where the picture reads from top to bottom. */
const down = (): HTMLSpanElement => box(`ir:mx-auto ir:block ir:h-ir-4 ir:w-[calc(var(--rule-width)*2)] ${LINE} ir:@4xl:hidden`);

/**
 * `ir-layers-picture`: how the system fits together. Four layers, State, UI config and brand, Components, and Content,
 * language and region, each register into one state registry, through the check. A web socket sends each change back
 * out to everyone who subscribed: the layers themselves, an app in any framework, a plain page, an AI agent, the site's
 * build. On a loop, dots carry a change in and fan it out, and each listener lights up.
 * Text slots: `label` (what the picture shows, for a screen reader) and `words` (the forty-four names in the picture,
 * separated by upright bars, in the order the card gives).
 *
 * This block is registered from outside the product, the way a company registers its own.
 *
 * It is a picture, not a control. Every part is a plain box filled with the brand's settings. A person who asked for
 * less motion sees it complete and still.
 */
export class IrLayersPicture extends IrBlock {
  static readonly observedAttributes = ['label', 'words'] as const;

  declare label: string;
  declare words: string;

  protected override update(): void {
    this.paint('ir:block ir:min-w-0 ir:@container');
    this.setAttribute('role', 'img');
    this.pass(this, 'aria-label', this.getAttribute('label'));
    const words = (this.getAttribute('words') ?? '').split('|').map(word => word.trim());
    const word = (at: number): string => words[at] ?? '';

    const whole = box('ir:grid ir:gap-ir-3 ir:@4xl:grid-cols-[minmax(0,1.25fr)_2.5rem_minmax(0,0.85fr)_2.5rem_minmax(0,1fr)] ir:@4xl:gap-0 ir:@4xl:items-center');

    // The layers. Each registers on the way in, and listens on the way out.
    const left = box('ir:relative ir:grid ir:gap-ir-3 ir:@4xl:auto-rows-fr');
    for (const layer of LAYERS) {
      const row = box('ir:flex ir:items-center');
      const frame = box('ir:grid ir:min-w-0 ir:flex-1 ir:content-start ir:gap-ir-2 ir:bg-ir-surface ir:p-ir-3 ir:ir-frame-tier');
      frame.append(box('ir:block ir-type-heading ir:text-ir-size-heading ir:leading-none ir:text-ir-ink', word(layer.name)));
      frame.append(box('ir:block ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted', word(layer.base)));
      const boxes = box('ir:flex ir:flex-wrap ir:gap-ir-1');
      for (const [at, built] of layer.parts) boxes.append(box(`${CHIP} ${built ? PART : LATER}`, word(at)));
      for (const [at, built] of layer.registries) boxes.append(box(`${CHIP} ${built ? REGISTRY : LATER}`, word(at)));
      frame.append(boxes, box(LISTEN, word(layer.listens)));
      row.append(frame, wire('ir:hidden ir:w-ir-5 ir:flex-none ir:@4xl:block', 'ir-flow-in'));
      left.append(row);
    }
    left.append(bus('end', LAYERS.length));

    // The door and the registry behind it, then the web socket.
    const middle = box('ir:grid ir:gap-0');
    const door = box('ir:block ir:border-[length:calc(var(--rule-width)*2)] ir:border-ir-mark-surface ir:px-ir-3 ir:py-ir-2 ir:text-center');
    door.append(box('ir:block ir-type-heading ir:text-ir-size-body ir:text-ir-ink', word(32)), box('ir:block ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted', word(33)));
    const hub = box(`ir:grid ir:gap-ir-1 ir:bg-ir-button-surface ir:px-ir-3 ir:py-ir-4 ir:text-center ir:text-ir-button-ink ${move('ir-flow-hub')}`);
    hub.append(box('ir:block ir-type-heading ir:text-ir-size-heading ir:leading-none', word(34)), box('ir:block ir:font-ir-body ir:text-ir-size-small', word(35)));
    const socket = box('ir:grid ir:gap-ir-1 ir:bg-ir-surface ir:px-ir-3 ir:py-ir-3 ir:text-center ir:text-ir-ink ir:ir-frame-tier');
    socket.append(box('ir:block ir-type-heading ir:text-ir-size-heading ir:leading-none', word(36)), box('ir:block ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted', word(37)));
    const join = box(`ir:mx-auto ir:block ir:h-ir-3 ir:w-[calc(var(--rule-width)*2)] ${LINE}`);
    middle.append(door, box(`ir:mx-auto ir:block ir:h-ir-3 ir:w-[calc(var(--rule-width)*2)] ${LINE}`), hub, join, socket);

    // Everyone who subscribed. The same change reaches all of them at once.
    const right = box('ir:relative ir:grid ir:gap-ir-2 ir:@4xl:auto-rows-fr');
    for (const [at, built] of SUBSCRIBERS) {
      const row = box('ir:flex ir:items-center');
      const who = box(`ir:block ir:min-w-0 ir:flex-1 ir:px-ir-3 ir:py-ir-2 ir:font-ir-body ir:text-ir-size-small ${built ? `ir:bg-ir-surface ir:text-ir-ink ir:ir-frame-tier ${move('ir-flow-arrive')}` : LATER}`, word(at));
      row.append(wire('ir:hidden ir:w-ir-5 ir:flex-none ir:@4xl:block', 'ir-flow-out'), who);
      right.append(row);
    }
    right.append(bus('start', SUBSCRIBERS.length));

    whole.append(
      left,
      wire('ir:hidden ir:@4xl:block', 'ir-flow-in'),
      down(),
      middle,
      down(),
      wire('ir:hidden ir:@4xl:block', 'ir-flow-out'),
      right,
    );
    this.replaceChildren(whole);
  }
}

reflect(IrLayersPicture);
