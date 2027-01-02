import type { Constraint } from './constraints.ts';
/** A small subset of JSON Schema. It is all the prototype needs to describe plain data. */
import type { BrandSides } from './sides.ts';

export interface Schema {
  /** `file` is a file a person chose. Only a writing call takes one, at the top of its `takes` (0158, IR690). */
  readonly type?: 'string' | 'number' | 'integer' | 'boolean' | 'object' | 'array' | 'file';
  readonly enum?: readonly (string | number | boolean)[];
  readonly properties?: Readonly<Record<string, Schema>>;
  readonly required?: readonly string[];
  readonly items?: Schema;
  /** On an object: every field not named in `properties` is allowed, and has this shape. A map, written `{ "[key]": shape }`. */
  readonly values?: Schema;
  readonly description?: string;
  /**
   * On a string setting: what the text must name. `route` is the route of a page in the definition,
   * `brand` is a brand in `inregister.json`, and `field` is the `field` setting of a field placed in the same card.
   * `columns` is a number of columns from 1 to 6 that may change at Tailwind's breakpoints, written `"1 md:2 xl:3"`.
   * `icon` is an icon every brand's icon set has, by its shared name, or pinned to one set as `"set:name"`.
   * `image` is the name of a registered image.
   * The check enforces it. `validate` does not look at it.
   */
  readonly format?: Format;
  /** The name of the scale this setting takes a step from, written `scale:space` in a card. `enum` then holds the scale's steps. */
  readonly scale?: string;
  /** With `scale`: values that are allowed besides the scale's steps, such as `fill`. Written `scale:space | fill`. */
  readonly extra?: readonly (string | number | boolean)[];
  /**
   * With `scale`: the setting may also change at Tailwind's screen sizes. Written `scale:space per screen` in a card, and
   * given as a step for the smallest screen, then a step at each size where it changes: `"5 lg:6"` (0040). Every part is a step.
   */
  readonly responsive?: boolean;
}

/** The things a string setting can be required to name. */
export const FORMATS = ['route', 'brand', 'field', 'columns', 'icon', 'image', 'path', 'column-steps', 'field-of-value', 'changing', 'address', 'json'] as const;
export type Format = (typeof FORMATS)[number];

/**
 * The three levels, smallest first (0066): an atom is coded, a block is a composition of atoms and other blocks, and a page
 * is a composition with a route.
 */
export const LEVELS = ['atom', 'block', 'page'] as const;
export type Level = (typeof LEVELS)[number];

/**
 * The level names before 0066. A card that still says one is read as a block for this release, and the check warns (IR177).
 * A later release refuses them.
 */
export const OLD_LEVELS = ['molecule', 'organism', 'template'] as const;

/** The folder of a definition that holds the product's atoms (0066), and the name it had before, still read for this release. */
export const ATOMS_FOLDER = 'atoms';
export const OLD_ATOMS_FOLDER = 'blocks';

/** Whether a card's file is in the definition's own atoms folder, under its name now or before 0066. */
export function inAtomsFolder(file: string): boolean {
  return file.startsWith(`${ATOMS_FOLDER}/`) || file.startsWith(`${OLD_ATOMS_FOLDER}/`);
}

/**
 * "Take this value from somewhere", by dotted path. Example: `{ "$bind": "plan.name" }`.
 *
 * `via` passes the value through a named helper, and `args` are what the helper is given besides the value:
 * `{ "$bind": "plan.id", "via": "equals", "args": { "to": { "$bind": "props.chosenPlan" } } }`.
 * An arg is a literal or another bind.
 */
export interface Bind {
  readonly $bind: string;
  readonly via?: string;
  /**
   * The name of a formatter (0067): the value is shown as words in the page's language and region, such as
   * `{ "$bind": "data.total", "as": "money" }`. A bind has `via` or `as`, never both. `args` go to whichever it names.
   */
  readonly as?: string;
  readonly args?: Readonly<Record<string, unknown>>;
}

/** The kinds of formatter the product codes once on every platform (0067). A named formatter is one of these with its settings. */
export const FORMATTER_KINDS = ['number', 'money', 'percent', 'duration', 'compact', 'ordinal', 'list', 'relative-time', 'date', 'unit'] as const;
export type FormatterKind = (typeof FORMATTER_KINDS)[number];

/** How long the words of a formatter are: `long` writes units out, `short` shortens them, `narrow` is the shortest. */
export const FORMATTER_DISPLAYS = ['long', 'short', 'narrow'] as const;
export type FormatterDisplay = (typeof FORMATTER_DISPLAYS)[number];

/** What a duration's value counts. */
export const DURATION_UNITS = ['seconds', 'minutes', 'hours'] as const;
export type DurationUnit = (typeof DURATION_UNITS)[number];

/** How a list's items are joined: `and`, `or`, or side by side as the parts of one amount. */
export const LIST_JOINS = ['and', 'or', 'unit'] as const;
export type ListJoin = (typeof LIST_JOINS)[number];

/** Digits after the point for values whose size is below `below`. The first step that fits wins. */
export interface PrecisionStep {
  readonly below: number;
  readonly precision: number;
}

/** The settings each kind of formatter takes, besides `purpose`, `kind` and `cases`. */
export const FORMATTER_SETTINGS: Readonly<Record<FormatterKind, readonly string[]>> = {
  number: ['precision', 'steps', 'sign', 'grouping', 'marks'],
  money: ['currency', 'precision', 'steps', 'sign', 'grouping', 'marks'],
  percent: ['precision', 'steps', 'sign', 'grouping', 'marks'],
  duration: ['unit', 'display', 'clock', 'keephour'],
  compact: ['precision', 'display'],
  ordinal: ['word'],
  list: ['join', 'display'],
  'relative-time': ['display'],
  date: ['shows', 'display', 'word', 'seconds', 'hours', 'am', 'pm'],
  unit: ['unit', 'display', 'precision', 'steps', 'sign', 'grouping', 'marks'],
};

/** When a number is written with its sign: the minus of one below nothing, or a plus too (0211). */
export const NUMBER_SIGNS = ['auto', 'always'] as const;
export type NumberSign = (typeof NUMBER_SIGNS)[number];

/**
 * The marks between thousands and before the digits after the point, by name, for a figure that must read the same in every
 * language, such as on an invoice kept in one country's way (0211). Left out, the page's language decides (0067).
 */
export const NUMBER_MARKS = ['comma-point', 'point-comma', 'space-comma', 'space-point', 'apostrophe-point'] as const;
export type NumberMarks = (typeof NUMBER_MARKS)[number];

/** The clock a time is written on: 12 or 24 hours. Left out, the language's own. */
export const CLOCK_HOURS = ['12', '24'] as const;
export type ClockHours = (typeof CLOCK_HOURS)[number];

/** What a date formatter writes: the day with its year, the day and month alone, the time, or the month and its year. */
export const DATE_SHOWS = ['date', 'day-month', 'time', 'month', 'month-name', 'year', 'weekday', 'day', 'weekday-date', 'numeric', 'date-time', 'quarter'] as const;
export type DateShows = (typeof DATE_SHOWS)[number];

/** What a bind may hand each kind of formatter in `args`, besides the value. */
export const FORMATTER_ARGS: Readonly<Record<FormatterKind, readonly string[]>> = {
  number: [],
  money: ['currency'],
  percent: [],
  duration: [],
  compact: [],
  ordinal: [],
  list: [],
  'relative-time': ['now'],
  date: ['to'],
  unit: ['unit'],
};

/**
 * The helpers the product ships, each with code on every platform it targets (0069). A site combines these, and adds its own as
 * steps made of them (0084): one that is not here and has no steps has nothing to run, and the check refuses it (IR318).
 * The web's test holds this list to the code in `packages/web/src/helpers.ts`.
 */
const SHIPPED = [
  'added',
  'appended',
  'at',
  'average',
  'by-day',
  'changed',
  'column-groups',
  'compare',
  'computed',
  'count',
  'date-add',
  'date-at',
  'date-days',
  'date-gap',
  'date-part',
  'date-test',
  'day-refusal',
  'divided',
  'dropped',
  'equals',
  'first-unread',
  'grid-pages',
  'grid-rows',
  'grouped',
  'grouped-levels',
  'holds',
  'holds-all',
  'holds-part',
  'join',
  'kept',
  'keys',
  'least',
  'match',
  'most',
  'moved',
  'not',
  'now',
  'number-run',
  'numbered',
  'pivot',
  'or',
  'ordered',
  'page-range',
  'page-step',
  'page-window',
  'picture-file',
  'place-of',
  'plus',
  'read-number',
  'share-cells',
  'sorted',
  'taken',
  'text-direction',
  'text-changes',
  'time-out',
  'times',
  'toggled',
  'tone-for',
  'total',
  'values',
  'where',
  'with-field',
] as const;
export type ShippedHelper = (typeof SHIPPED)[number];
export const SHIPPED_HELPERS: readonly string[] = SHIPPED;

/**
 * The helpers a release keeps out of its core, by the file each is in (0284): `web/helpers/<file>.js`. Most pages use none of
 * them, so a site's `web/blocks.js` imports only the files of those its definition uses.
 */
export const HELPER_FILES: Readonly<Record<string, readonly ShippedHelper[]>> = {
  dates: ['by-day', 'date-add', 'date-at', 'date-days', 'date-gap', 'date-part', 'date-test', 'day-refusal', 'now', 'time-out'],
  groups: ['column-groups', 'computed', 'grouped', 'grouped-levels', 'number-run', 'numbered', 'pivot', 'share-cells'],
  pages: ['grid-pages', 'grid-rows', 'page-range', 'page-step', 'page-window', 'place-of'],
  words: ['read-number', 'text-changes', 'text-direction'],
};

/** The word every formatter shows for a value that is missing, in each language (0067). */
export const MISSING_WORD = 'format.missing';

/** One worked example of a formatter, in one language. Every platform's version must give `gives`. */
export interface FormatterCase {
  readonly value: unknown;
  /** A language of the definition, or a language with a region, such as `en-NZ`. */
  readonly language: string;
  readonly args?: Readonly<Record<string, unknown>>;
  readonly gives: string;
}

/**
 * A named formatter (0067): one of the product's kinds with its settings. The product gives one of each kind under the
 * kind's own name, and a company adds its own the same way, in its own `formatters.json`.
 */
export interface Formatter {
  readonly purpose: string;
  readonly kind: FormatterKind;
  /** Digits after the point, for number, money, percent and compact. */
  readonly precision?: number;
  /** Digits after the point by size, for number, money and percent. A value not below any step takes `precision`. */
  readonly steps?: readonly PrecisionStep[];
  /** The currency, an ISO 4217 code such as NZD, for money. A bind may hand it in `args` instead. */
  readonly currency?: string;
  /**
   * For a duration, what its value counts (`DURATION_UNITS`), minutes when left out. For a unit formatter, the unit the value is
   * in, by its `Intl` name, such as `kilometer` or `kilometer-per-hour`. A bind may hand that one in `args` instead.
   */
  readonly unit?: string;
  readonly display?: FormatterDisplay;
  /** For a number: `always` writes a plus sign before one above nothing (0211). */
  readonly sign?: NumberSign;
  /** For a number: `false` writes no marks between thousands. */
  readonly grouping?: boolean;
  /** For a number: the marks used in place of the language's own. */
  readonly marks?: NumberMarks;
  /** For a duration: `true` writes it as a clock does, `1:02:03`, and not in words. */
  readonly clock?: boolean;
  /** For a duration written with `clock`: `true` writes the hour under an hour too, `0:02:03`, so a running time keeps its width. */
  readonly keephour?: boolean;
  /** For a time: `true` writes the seconds too. */
  readonly seconds?: boolean;
  /** For a time: a clock of 12 or of 24 hours. */
  readonly hours?: ClockHours;
  /** For a time on a 12 hour clock: the shared words written before and after noon, in place of the language's own. */
  readonly am?: string;
  readonly pm?: string;
  /** How a list's items are joined. `and` when left out. */
  readonly join?: ListJoin;
  /** What a date formatter writes. The default is `date`. */
  readonly shows?: DateShows;
  /**
   * For ordinal: the shared word whose forms, one for each ordinal rule of the language, place the number at `{count}`. A date
   * formatter that names one writes the day of the month with it, as in June 15th (0211).
   */
  readonly word?: string;
  readonly cases: readonly FormatterCase[];
}

/** One worked example of a helper. Every platform's version of the helper must give `gives`. */
export interface HelperCase {
  readonly value: unknown;
  readonly args?: Readonly<Record<string, unknown>>;
  /** The language the case is read in, for a helper that orders words (0074). Left out, `en`. */
  readonly language?: string;
  readonly gives: unknown;
}

/**
 * A named helper: a small pure function a structure can pass a value through.
 * The definition holds its name, shapes and worked examples. Each platform holds the code of the product's own. A site's own
 * has no code: it has `steps`, each one of the product's (0084), and a dot in its name.
 */
export interface Helper {
  readonly purpose: string;
  /** The shape of `args`. */
  readonly takes?: Schema;
  /** The shape of the value it is passed (0069). The check refuses a bind whose value does not fit (IR317). Left out, any value. */
  readonly value?: Schema;
  /**
   * What it gives has the shape of the value it was passed, such as a list with some items kept (0069). The check then reads
   * the bind's shape from its value, so a list of rows stays a list of rows. `returns` still holds the worked cases.
   */
  readonly keepsShape?: boolean;
  /** Its `value` is a list, and it may also be passed a group, whose fields it works on (0074). */
  readonly orGroup?: boolean;
  readonly returns: Schema;
  /** A site's own helper (0084): named steps in order, each a bind through one helper that reads `value`, `args` or `steps`. */
  readonly steps?: Readonly<Record<string, Bind>>;
  /** With `steps`: what the helper gives, most often the last step, `{ "$bind": "steps.last" }`. */
  readonly gives?: unknown;
  readonly cases: readonly HelperCase[];
}

/**
 * "Use these words from the content side."
 *
 * `select` picks one of a family of keys from data:
 * `{ "$word": "role", "select": { "$bind": "person.role" } }` reads `role.owner`, `role.editor` and so on.
 * `values` fills the blanks in a sentence.
 */
export interface WordRef {
  readonly $word: string;
  readonly select?: Bind;
  readonly values?: Readonly<Record<string, Bind>>;
}

/** Text given to a block. It is never a literal. It comes from words or from content. */
export type TextValue = Bind | WordRef;

/** One of a block's text slots, as listed on its card. */
export interface TextSlot {
  readonly shape: 'plain' | 'with-blanks';
  readonly required: boolean;
  /**
   * The name of an event. The words are needed when a page ties that event to an action, because the control that
   * raises it is drawn only with them, such as the remove button of a tag. The check says when they are missing (IR216).
   */
  readonly requiredFor?: string;
  /** Blanks the block fills itself, such as `value` in "{value} degrees", so a shared word given here keeps them. */
  readonly blanks?: readonly string[];
  readonly purpose?: string;
}

/** What happens when a block raises an event: a named action is asked for. */
export interface ActionRef {
  readonly action: string;
  readonly args?: Readonly<Record<string, unknown>>;
}

/**
 * Sets local values of the composition the node is written in (0053, answer 4): `{ "set": { "local.editing": true } }`. Each
 * key is `local.<name>`, a value the card declares under `local`; each value is a plain value or a bind. Nothing leaves the
 * composition: local values are not in the state registry, and only what reads them is drawn again.
 */
export interface SetRef {
  readonly set: Readonly<Record<string, unknown>>;
}

/**
 * Raises one of the composition's own events, as its card lists it under `events` (0053, answer 4): `{ "raise": "saved" }`.
 * The page that placed the composition answers it with `on`, as it answers an atom's event. `args` is what the event carries.
 */
export interface RaiseRef {
  readonly raise: string;
  readonly args?: Readonly<Record<string, unknown>>;
}

/**
 * Asks the overlay stack to open the overlay with this handle (0053, answer 4): `{ "open": "edit" }`. The handle names an
 * `overlay` in the same composition or page, or a composition placed there whose root is one overlay. A second overlay is
 * refused while one is open, unless it is marked `stacking`.
 */
export interface OpenRef {
  readonly open: string;
}

/** Asks the overlay stack to close the overlay with this handle, and any stacked on top of it: `{ "close": "edit" }`. */
export interface CloseRef {
  readonly close: string;
}

/**
 * When a step acts (0134), written beside what it does: `{ "debounce": 300, "action": "books.search" }`. The times are in
 * milliseconds, one of the three on a step. A step that waits does not hold up the steps after it.
 */
export interface StepTiming {
  /** Acts once the event has been quiet for this long, on the newest one. */
  readonly debounce?: number;
  /** Acts at once, then at most once in this long, on the newest event. */
  readonly throttle?: number;
  /** Acts this long after each event. */
  readonly delay?: number;
  /** Acts the first time only, for as long as the block is drawn. */
  readonly once?: true;
}

/** The keys of a step that say when it acts, the three waits first. */
export const STEP_WAITS = ['debounce', 'throttle', 'delay'] as const;
export const STEP_TIMING = [...STEP_WAITS, 'once'] as const satisfies readonly (keyof StepTiming)[];

/** The least and the most a step may wait, in milliseconds. Less is no wait, and more reads as a page that is broken. */
export const STEP_WAIT = { least: 100, most: 2000 } as const;

/**
 * What an event of a placed block does: asks for an action, sets local values, raises the composition's event, or opens or closes
 * an overlay. Each may say when it acts.
 */
export type OnRef = (ActionRef | SetRef | RaiseRef | OpenRef | CloseRef) & StepTiming;

/**
 * What one event of a placed block does: one step, or a list of steps run in order, each one an `OnRef`, such as
 * `[{ "action": "team.save" }, { "close": "edit" }]`. Each step is held to the rules it would meet on its own.
 */
export type OnSteps = OnRef | readonly OnRef[];

/** The steps of one event, in order: the one step, or each step of the list. */
export function stepsOf(value: OnSteps | undefined): readonly OnRef[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value as OnRef];
}

/** Whether an `on` entry asks for a named action, the only kind that reaches shared state or the backend. */
export function isActionRef(ref: OnRef): ref is ActionRef {
  return typeof (ref as Partial<ActionRef>).action === 'string';
}

/**
 * One value a composition holds itself (0053, answer 4): its shape and the value it starts with. Read as `@local.<name>`, set
 * with `{ "set": { "local.<name>": ... } }`. Each drawn copy of the composition has its own. A value is either passed in by the
 * page (a setting) or local, never both (IR145).
 */
export interface LocalValue {
  readonly shape: Schema;
  readonly start: unknown;
  readonly purpose?: string;
}

/** With a written reason, says "this is not a copy of that". */
export interface DistinctFrom {
  readonly name: string;
  readonly reason: string;
}

/** One placed block inside a page or a composite. Plain data. */
export interface CompositionNode {
  readonly use?: string;
  readonly props?: Readonly<Record<string, unknown>>;
  readonly text?: Readonly<Record<string, TextValue>>;
  readonly slots?: Readonly<Record<string, readonly CompositionNode[]>>;
  readonly each?: Bind;
  readonly as?: string;
  /**
   * With `each`: what tells one item from another, read in the item's own scope, such as `{ "$bind": "plan.id" }` (0053).
   * The page drawer keeps each item's elements by it, so a list that reorders moves them, and one that loses an item keeps
   * the rest, with their focus and what a person typed. The check refuses a repeated list without one (IR144).
   *
   * Without `each`, plain words: the item of the composition this node goes with, in a slot that composition picks from
   * (0057), such as `"key": "billing"` on a panel given to tabs. Only a node placed straight in such a slot takes one (IR352).
   */
  readonly key?: Bind | string;
  readonly when?: Bind;
  /** For each event the entry raises, what it does: one step, or several run in order. */
  readonly on?: Readonly<Record<string, OnSteps>>;
  /** Marks the spot where the parent's own slot content goes. A node has either `use` or `outlet`. */
  readonly outlet?: string;
  /**
   * With `outlet`, inside an `each`: draws only what the page placed in the slot with this `key` (0057), such as
   * `{ "outlet": "panels", "pick": "@tab.key" }`, so each item of the composition's list holds any blocks the page gives it.
   * The page writes `"key": "<item key>"` on each block it places in that slot (IR351, IR352).
   */
  readonly pick?: Bind;
  /**
   * Makes what this node draws a size container, like Tailwind's `@container`. With a name, like `@container/page`.
   * Blocks inside can then follow its width, such as masonry's `"1 @3xl/page:2 @6xl/page:3"`. Put it on a block that
   * fills the width it is given (a layout block), not on one that shrinks to fit its words.
   */
  readonly container?: string | true;
  /** How what this node draws arrives when it is shown by `when`: none, fade, rise or slide. Motion follows the brand and stops for a person who asked for less. */
  readonly enter?: MotionStep;
  /** How it goes when `when` turns false. The same steps as `enter`. */
  readonly leave?: MotionStep;
  /** How long `enter` and `leave` take: the brand's quick or steady motion time, or twice the steady one. Only with one of them (0201). */
  readonly pace?: MotionPace;
  /** The pace curve of `enter` and `leave`: the brand's, or a named one. Only with one of them (0201). */
  readonly ease?: MotionEase;
  /** How long `enter` and `leave` wait before they start. A wait is time, not motion, so an arrival waits for everybody (0201). */
  readonly delay?: MotionDelay;
  /** With `when`: what the node draws stays on the page, out of sight and out of reach, so what was typed in it is kept (0201). */
  readonly keepmounted?: boolean;
  /**
   * With `each` and `key`: only the rows near what is seen are on the page (0213), with the first, the last, the focused and the
   * chosen ones. `current` names the chosen key or keys, so a chosen row far away is mounted too. `words` is what typing looks
   * for in a row; left out, the item's own words, its label or its name.
   */
  readonly window?: boolean | { readonly current?: unknown; readonly words?: unknown };
  /** Where focus goes first when a behaviour moves focus into something that holds this node (0201). */
  readonly focusfirst?: boolean;
  /**
   * `hover` keeps what the node draws unseen until the area it sits in is pointed at or has focus. It stays in the Tab order and
   * is read out, and is always seen where there is no pointer to hover with (0201).
   */
  readonly reveal?: Reveal;
  /**
   * What is drawn in this node's place while its `when` is false (0040). Only with `when`. The same kind of list as a slot.
   * When `when` reads shared state, the two take turns as it changes.
   */
  readonly otherwise?: readonly CompositionNode[];
  /**
   * When the `enter` step plays. `draw` (the default) plays it each time the node is drawn: on the page's first paint, and each
   * time `when` turns it on. `view` waits until the node first comes into view. Only with `enter` (0040).
   */
  readonly enterOn?: EnterOn;
  /**
   * With `each` and `enter`: each item starts its `enter` a step later than the one before, a step of the brand's `stagger`
   * scale such as `regular` (0040). It stops, with all motion, for a person who asked for less.
   */
  readonly stagger?: string;
  /**
   * Whether what this node draws is on paper (0032): `show` prints it even when its card says it is hidden in print, such as a
   * closed drawer whose words print as the page; `hide` keeps it off paper; `only` shows it on paper and never on screen, such
   * as a phone number written only on the printed page. Left out, the card's own `print` decides. Fixed by the product.
   */
  readonly print?: PrintUse;
  /**
   * The screen widths what this node draws is shown at (0100), by Tailwind's breakpoints: `lg` shows it from that width up,
   * `max-lg` only below it. At any other width it is not drawn on screen at all, so neither the keyboard nor a screen reader
   * reaches it. Left out, it is shown at every width. Fixed by the product.
   */
  readonly screens?: ScreensUse;
  /**
   * Draws what this node draws as a part of its own (0051): inside a shadow root on an element of its own, apart from the
   * page's CSS, with the page's one shared blocks stylesheet adopted there. Only at the root of a whole part: never inside a
   * block that owns what it holds (a list, a form, a field group, a table, tabs), and no field reference may cross its edge
   * (IR141). Where no shared sheet is installed, as on a page drawn on a server, the part is drawn in the page.
   */
  readonly part?: boolean;
  /**
   * Names this part of its composition, such as `"title"`, so a bind in the same composition can point at it as
   * `@handle.title`: for ARIA links such as `aria-labelledby`, `aria-controls` and `aria-describedby`, or a field's label (0053).
   * The bind gives the part's id. No one types an id: the runtime makes it from the part's address (the registry, the
   * composition's name, its place in the page tree and the handle), the same on a server and in a browser. A handle is
   * lowercase letters, digits and hyphens, starting with a letter, and is used once in a composition (IR143); a pointer to a
   * handle the composition does not have is refused (IR304).
   */
  readonly handle?: string;
  /**
   * Settings this use sets on the parts of the composition it uses, by handle and then setting (0053, answer 6), such as
   * `{ "close": { "tap": "roomy" } }`. Written in the shorthand as `"close.tap": "roomy"`. A composition is an open arrangement:
   * any setting of any handled part may be set, held to the same steps and rules as a setting on a use of that block (IR105,
   * IR125, IR136). The value takes the place of what the composition wrote for that setting of that part; a bind is read where
   * the use is written. Refused: a handle the composition does not have, a setting the part does not take, a setting the
   * composition ties to a part's id (IR305); the same setting also reached by a setting of the use (IR306); a setting the
   * application owner locked in `locks.json` (IR308).
   */
  readonly reach?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  /**
   * Behaviours attached to the atom this node draws (0053), run in the order written: `dismiss`, `trap-focus`, `select-one`
   * and the rest of the behaviour registry. Each draws nothing and does one thing, and writes its ARIA onto the atom's named
   * control. Only an atom takes them (IR151). Written `"behaviours": ["dismiss", { "trap-focus": { "active": "@props.open" } }]`.
   */
  readonly behaviours?: readonly BehaviourUse[];
}

/** One behaviour on a node: its name, and the values it reads, each a bind or a plain value (0053). */
export interface BehaviourUse {
  readonly use: string;
  readonly with?: Readonly<Record<string, unknown>>;
}

/**
 * The kinds of value a behaviour reads. `handle` is the id of one named part (`@handle.title`); `parts` is every part a
 * handle names, in page order, such as one tab panel per tab. Fixed by the product.
 */
export const BEHAVIOUR_READ_TYPES = ['boolean', 'number', 'string', 'list', 'handle', 'parts'] as const;
export type BehaviourReadType = (typeof BEHAVIOUR_READ_TYPES)[number];

/** One value a behaviour reads. */
export interface BehaviourRead {
  readonly type: BehaviourReadType;
  readonly description: string;
  /** For a `string`: the values it takes. */
  readonly enum?: readonly string[];
  /** Whether a use must give it. */
  readonly required?: boolean;
  /** For a `handle`: the part must be something a person can press, a button, since the behaviour waits for its press. */
  readonly press?: boolean;
}

/**
 * Where a behaviour keeps ARIA true. `element` is the atom's own element, `control` the one its card names, `items` the
 * control of each block in its slots, `outside` the rest of the page, `cells` the cells of a control that is a table and
 * what is in them (#229). Any other place is a read of type `handle` or
 * `parts`: the part it points at. Fixed by the product.
 */
// `typed` is the control when it is a typed field, which a behaviour dresses otherwise than a button.
export const BEHAVIOUR_PLACES = ['element', 'control', 'typed', 'items', 'outside', 'cells'] as const;

/** A WCAG 2.2 success criterion a behaviour meets, how it meets it, and any alternative it needs beside it. */
export interface BehaviourCriterion {
  /** Such as "2.1.2". */
  readonly criterion: string;
  /** Such as "No Keyboard Trap". */
  readonly name: string;
  readonly how: string;
  /** What must sit beside the behaviour for the criterion to hold, such as buttons beside a drag (2.5.7). */
  readonly alternative?: string;
}

/**
 * Something a behaviour needs beside it (0053), held by the check (IR156, IR153). One of:
 * - `behaviour`: another behaviour on the same atom;
 * - `onePerItem`: a read of type `parts` that names one part for each item of the atom, repeated over the same list;
 * - `wayOut`: a boolean read that something on the page or the composition can set back to false, so a person is never held.
 */
export type BehaviourNeed =
  | { readonly behaviour: string; readonly why: string }
  | { readonly onePerItem: string; readonly why: string }
  | { readonly wayOut: string; readonly why: string };

/**
 * A behaviour's card (0053): everything known about it without its code. A behaviour draws nothing and does one thing. It
 * attaches to an atom through a composition node's `behaviours` list, and writes only the ARIA its card names.
 */
/**
 * A set of named looks for one block (0063). Each variant is a bundle of that block's own settings, and each value is a
 * step of a brand scale or a brand setting name: never a length, a colour, a shadow or any CSS. A use picks one with `"variant": "<name>"`.
 */
export interface VariantCard {
  readonly name: string;
  readonly kind: 'variants';
  /** The name the set's looks are asked for within, so `"antd"` gives `antd.default` (0070). Without it the names are bare. */
  readonly as?: string;
  readonly block: string;
  readonly purpose: string;
  readonly variants: Readonly<Record<string, { readonly purpose?: string; readonly settings: Readonly<Record<string, unknown>> }>>;
  readonly file: string;
}

export interface BehaviourCard {
  readonly name: string;
  readonly kind: 'behaviour';
  readonly purpose: string;
  readonly aliases?: readonly string[];
  /** The file that does it on each target, relative to the card, as for a coded block: `{ "web": "dismiss.ts" }`. */
  readonly targets?: Readonly<Record<string, string>>;
  /** The controls it may sit on, by the tag an atom's card names in `control` (`self` for the atom's own element). Left out, any. */
  readonly attachesTo?: readonly string[];
  /** Whether it works over the blocks in the atom's slots, one item each. */
  readonly items?: boolean;
  /** What a use hands it, by name. */
  readonly reads: Readonly<Record<string, BehaviourRead>>;
  /** Events it raises on the atom, each with the shape of what it carries. A node answers them with `on`, as an atom's own. */
  readonly raises?: Readonly<Record<string, Schema>>;
  /** The ARIA it keeps true, by place: `{ "control": ["aria-expanded"], "items": ["tabindex"] }`. One owner per attribute per atom (IR152). */
  readonly aria?: Readonly<Record<string, readonly string[]>>;
  /** Where it moves focus, in plain words, when it does. */
  readonly focus?: string;
  /** The keys it takes, such as "Escape" or "ArrowDown". One owner per key per atom (IR152). */
  readonly keys?: readonly string[];
  /** The pointer gestures it takes, such as "press outside" or "drag". */
  readonly gestures?: readonly string[];
  /** The WCAG 2.2 criteria it meets. */
  readonly wcag: readonly BehaviourCriterion[];
  /** What it needs beside it. */
  readonly needs?: readonly BehaviourNeed[];
  /** The brand's motion settings it reads, such as "motion-quick". Reduced motion turns every one off. */
  readonly motion?: readonly string[];
  /** Where this card was read from. Filled in by the loader. */
  readonly file: string;
}

/**
 * The application owner's locks, from `locks.json` at the root of their own definition (0053, answer 6): by composition, then
 * `<handle>.<setting>`, the reason it is locked. The check refuses a use that sets a locked setting, with the reason (IR308).
 * Never read from a released library, so the product's own compositions ship open.
 */
export type Locks = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** What one use of any block may say about paper (0032). Fixed by the product. */
export const PRINT_USES = ['show', 'hide', 'only'] as const;
export type PrintUse = (typeof PRINT_USES)[number];

/** What a use may say about the screen widths it is shown at (0100): from a breakpoint up, or only below it. Fixed by the product. */
export const SCREENS_USES = ['sm', 'md', 'lg', 'xl', '2xl', 'max-sm', 'max-md', 'max-lg', 'max-xl', 'max-2xl'] as const;
export type ScreensUse = (typeof SCREENS_USES)[number];

/** What a card says about paper when a use says nothing (0032): its block `prints`, or is `hidden` in print. Fixed by the product. */
export const PRINT_DEFAULTS = ['prints', 'hidden'] as const;
export type PrintDefault = (typeof PRINT_DEFAULTS)[number];

/** The steps of motion a node may arrive or leave with. Fixed by the product. */
export const MOTION_STEPS = ['none', 'fade', 'rise', 'slide', 'slide-end', 'drop', 'scale', 'pop', 'unfold', 'widen', 'turn', 'skew'] as const;
export type MotionStep = (typeof MOTION_STEPS)[number];

/** When a node's `enter` step plays: each time it is drawn, or the first time it comes into view. Fixed by the product. */
export const ENTER_ONS = ['draw', 'view'] as const;

/** Named times, paces and waits for one node's `enter` and `leave` (0201). The times behind them are the brand's or the product's. */
export const MOTION_PACES = ['quick', 'steady', 'slow'] as const;
export type MotionPace = (typeof MOTION_PACES)[number];
export const MOTION_EASES = ['brand', 'linear', 'in', 'out', 'spring'] as const;
export type MotionEase = (typeof MOTION_EASES)[number];
export const MOTION_DELAYS = ['short', 'regular', 'long'] as const;
export type MotionDelay = (typeof MOTION_DELAYS)[number];
/** When a node kept out of sight until its area is pointed at or focused comes back (0201). */
export const REVEALS = ['hover'] as const;
export type Reveal = (typeof REVEALS)[number];
export type EnterOn = (typeof ENTER_ONS)[number];

/** A block's card: everything known about it without its code. */
export interface BlockCard {
  readonly name: string;
  readonly level: Level;
  readonly purpose: string;
  readonly kind: 'coded' | 'composition';
  readonly props?: Schema;
  readonly text?: Readonly<Record<string, TextSlot>>;
  readonly slots?: readonly string[];
  /**
   * What a framework that owns the page may do to the block's children (0022). Required on a coded block with a slot.
   * `stable`: the block takes its children once and holds them, so the page gives it a fixed set.
   * `keyed`: the block keeps every child where the page put it and builds its own parts beside them, so the page may add, remove and reorder.
   * `free`: the block never moves or wraps its children, so the page may do anything.
   */
  readonly children?: 'stable' | 'keyed' | 'free';
  /** Events the block can raise, each with the shape of what it carries. A composition raises its own with `{ "raise": "<event>" }`. */
  readonly events?: Readonly<Record<string, Schema>>;
  /** For a composition: the values it holds itself, by name (0053). Not in the state registry; each drawn copy has its own. */
  readonly local?: Readonly<Record<string, LocalValue>>;
  /** Present when kind is "composition". */
  readonly composition?: readonly CompositionNode[];
  readonly distinctFrom?: readonly DistinctFrom[];
  /** `true` for a block that is a site's own (0188): the check warns, and does not refuse, when it is nearly another (IR403). */
  readonly own?: boolean;
  /** Other names people search for, such as "modal" for "dialog". None may be a name or an alias already in use. */
  readonly aliases?: readonly string[];
  /**
   * For a coded entry: the file that draws it on each target, by the target's name.
   * The path is relative to the card's own file. Example: `{ "web": "wordmark/web.ts" }`.
   * This and the card together are the registration.
   */
  readonly targets?: Readonly<Record<string, string>>;
  /** For a coded entry above atom level: the names of the entries it is made from. All must be at a lower level. */
  readonly madeFrom?: readonly string[];
  /** For a coded entry above atom level with a surface of its own: the one browser element it is built on, such as `dialog`. */
  readonly builtOn?: string;
  /**
   * For an atom: the element it makes once and keeps, by tag, such as `button` for `button` or `input` for `text-field` (0053).
   * A redraw changes its words, attributes and children, never the element, so a behaviour can write to it. `self` means the
   * atom's own element. The check requires it on every atom (IR714); the accessibility gate redraws every atom and fails if
   * the element is ever replaced.
   */
  readonly control?: string;
  /**
   * For an atom: the settings that choose which element its control is, such as a heading's `rank` (`h1` to `h4`) or a
   * region's `kind`. The browser cannot change an element's tag, so a change to one of these makes the control again. A
   * behaviour should sit on such an atom only where these settings do not change after the first draw.
   */
  readonly remakes?: readonly string[];
  /**
   * For an atom: other native elements its code draws that another atom already covers, each with the reason (IR706).
   * A deliberate left-out, in the way the left-out list is: said once, with why.
   */
  readonly alsoMakes?: Readonly<Record<string, string>>;
  /**
   * A block that a person can drag says so here: what dragging does, and the block or setting that does the same without
   * dragging (WCAG 2.5.7). The check refuses a card whose code drags and says nothing here (IR130).
   */
  readonly drag?: { readonly does: string; readonly instead: string };
  /**
   * Settings that only make sense together, or that fight, on one use of the block (0039). Each rule says: when `if` is given,
   * `needs` must be given too, and `refuses` must not be. The check refuses a use that breaks one (IR136). This is the one
   * way a card says it; the check has no other list.
   */
  readonly together?: readonly Together[];
  /**
   * Whether the block is on paper when a use says nothing (0032). Controls such as buttons, fields, navigation and close
   * buttons say `hidden`; content prints. Left out, a coded block made only from blocks hidden in print is hidden too, and
   * any other block prints. A use may still say `print: show`, `hide` or `only`.
   */
  readonly print?: PrintDefault;
  /** Where this card was read from. Filled in by the loader. */
  readonly file: string;
}

/** A value a rule may name for a setting. */
export type SettingValue = string | number | boolean;

/**
 * A setting on one use of a block: a name alone (`"icon"`), which is met when the setting is given any value; one name and
 * a value (`{ "look": "button" }`), which is met only when the setting is given that value; or one name and a list of values
 * (`{ "grow": ["first", "last"] }`), met when it is given any one of them. A setting left out has no value. A word of the
 * block counts as a setting, named alone.
 */
export type SettingGiven = string | Readonly<Record<string, SettingValue | readonly SettingValue[]>>;

/** One rule of a card's `together`: when `if` is met, `needs` must be met and `refuses` must not be. `why` says it in plain words. */
export interface Together {
  readonly if: SettingGiven;
  /** One setting, or a list of them of which any one is enough. */
  readonly needs?: SettingGiven | readonly SettingGiven[];
  readonly refuses?: SettingGiven;
  /** With this met, the rule says nothing: the one case where the two do go together. A list is met when all of it is. */
  readonly unless?: SettingGiven | readonly SettingGiven[];
  /** With `refuses`: one setting only does nothing beside the other, so it is refused only where one use writes both (0222). */
  readonly idle?: boolean;
  readonly why: string;
}

/** A page is an entry in the shared list too. It is always described as data. */
export interface PageCard extends BlockCard {
  readonly level: 'page';
  readonly kind: 'composition';
  readonly route: string;
  /**
   * Which content entry this page reads, and the shape it expects.
   * With `handedIn`, the app fetches the content from a real content system and hands it to the target when the page is drawn.
   * There are then no content files to check, and the target checks what it is handed against `shape`.
   */
  readonly content?: { readonly key: string; readonly shape: Schema; readonly handedIn?: boolean };
  /** Data the page needs, each from a named call. */
  readonly data?: Readonly<Record<string, { readonly call: string; readonly input?: Readonly<Record<string, unknown>>; /** A registered map, from `contract/maps.json`, that turns the answer into what the page's blocks draw. */ readonly map?: string }>>;
  /** Names (a slice, a field of one, or an action) whose owners activate when this page is reached. */
  readonly activates?: readonly string[];
  /** Slices whose `address` fields this page's address holds (0073). Their owners activate with the page. */
  readonly address?: readonly string[];
  /** Names whose owners' code is downloaded at idle and not run. */
  readonly warms?: readonly string[];
  /** The most owners that may be active right after entering this page. */
  readonly budget?: { readonly activates: number };
  /**
   * `signed-in`: the page is for a signed-in visitor only (0060). The page drawer draws the sign-in step named in
   * `inregister.json` instead, and the gateway refuses the page's calls with no session.
   */
  readonly needs?: PageNeed;
  /**
   * How the drawn page is framed. `full` (the default) gives it the brand's page padding, the whole screen's height and the
   * surface fill. `plain` draws none of them, for a site that draws one page inside its own layout.
   */
  readonly frame?: PageFrame;
  /**
   * Whether the page draws the brand's backdrop: its glows and grain over the surface (issue 146). Left out, a `full` page draws it
   * and a `plain` page does not. A `plain` page with `true` has glows with no page padding and no least height.
   */
  readonly backdrop?: boolean;
}

/** The ways a drawn page may be framed. Fixed by the product. */
export const PAGE_FRAMES = ['full', 'plain'] as const;
export type PageFrame = (typeof PAGE_FRAMES)[number];

export interface Manifest {
  readonly name: string;
  readonly brands: readonly string[];
  readonly defaultBrand: string;
  readonly brandNames: Readonly<Record<string, string>>;
  readonly languages: readonly string[];
  readonly defaultLanguage: string;
  readonly rightToLeft: readonly string[];
  /**
   * The regions this company writes for (0164), such as `NZ` and `AU`: two capital letters, or the three digits of a wider
   * area such as `419`. A region is the reader's or the page's, never a brand's. Left out, the language alone decides.
   */
  readonly regions?: readonly string[];
  /** The region a page is written for when nobody gives it one. One of `regions`. */
  readonly defaultRegion?: string;
  /** The targets this company ships to, such as `web`. The check warns when a page uses something one of them cannot draw. */
  readonly targets?: readonly string[];
  /** Folders outside the definition that hold more registrations, relative to the definition folder. */
  readonly registerFrom?: readonly string[];
  /**
   * A released library of blocks this definition is built on, as a folder relative to the definition folder.
   * The folder holds `library.json`, the blocks' cards, the settings every brand must give, and the helpers.
   * The blocks in it are locked: their code was checked when the release was made, and is not read again.
   */
  readonly library?: string;
  /** The page drawn as the sign-in step, in place of a page that `needs: signed-in` while no visitor is signed in (0060). */
  readonly signIn?: string;
  /** How state activates. `budget` is the most owners that may be active right after entering a page unless the page says its own. Default 6. */
  readonly state?: { readonly budget?: number };
  /** No longer used. The Redux Toolkit client is not written any more, and the check warns (IR629) while this is set. */
  readonly rtk?: boolean;
  /**
   * A command to run, from the definition folder, after the registry writes the generated files for an accepted `register`,
   * so a project's own types and bundles are not left stale. Run by a registry on your own machine only, never by a hosted one.
   */
  readonly postGenerate?: string;
  /**
   * The hosts a picture's address may come from when content supplies it (record 0031), such as `pictures.example.com`.
   * Exact host names only: no scheme, port, path or wildcard. Left out, content may supply no picture addresses.
   */
  readonly pictureHosts?: readonly string[];
  /**
   * The hosts another site's content may be framed from, such as `maps.example.com`, by the `embed` atom (record 0209).
   * Exact host names only. Left out, nothing is framed.
   */
  readonly frameHosts?: readonly string[];
  /**
   * The width each screen step starts at, in rem, such as `{ "md": "56rem" }` (record 0220). The steps are `sm` to `2xl`, the
   * ones settings already name. Widths grow from step to step and start above 20rem. A step left out keeps its usual width.
   */
  readonly screens?: Readonly<Partial<Record<'sm' | 'md' | 'lg' | 'xl' | '2xl', string>>>;
  /**
   * Says on purpose that some words are under 12px, down to `least`, and why (record 0082). Each setting under 12px is then a
   * warning (IR526) and not an error. Left out, 12px is the least size of words. No other floor moves.
   */
  readonly smallWords?: { readonly least: string; readonly reason: string };
  /**
   * Says the site is fixed at build time (record 0089): `generate` leaves out the cards and stylesheet rules its pages do not
   * reach. `keep` names blocks the site places in code of its own. Off unless asked for, and refused on a site that follows
   * a registry live, which is the normal way.
   */
  readonly fixedAtBuild?: boolean | { readonly keep?: readonly string[] };
}

/**
 * Every key `inregister.json` may have, in the order a reader meets them. The check refuses any other key (IR135), so a
 * misspelled one is not ignored in silence. `$schema` is allowed for an editor that reads it.
 */
export const MANIFEST_KEYS = ['$schema', 'name', 'brands', 'defaultBrand', 'brandNames', 'languages', 'defaultLanguage', 'rightToLeft', 'regions', 'defaultRegion', 'targets', 'registerFrom', 'pictureHosts', 'frameHosts', 'screens', 'smallWords', 'fixedAtBuild', 'library', 'signIn', 'state', 'rtk', 'postGenerate'] as const satisfies readonly ('$schema' | keyof Manifest)[];
/** Every key `state` in `inregister.json` may have. */
export const MANIFEST_STATE_KEYS = ['budget'] as const satisfies readonly (keyof NonNullable<Manifest['state']>)[];
/** Every key `smallWords` in `inregister.json` may have. */
export const MANIFEST_SMALL_WORDS_KEYS = ['least', 'reason'] as const satisfies readonly (keyof NonNullable<Manifest['smallWords']>)[];
/** Every key `fixedAtBuild` in `inregister.json` may have. */
export const MANIFEST_FIXED_KEYS = ['keep'] as const;
// A key added to Manifest and not to the lists above fails the typecheck here, so the check never refuses a key the product reads.
type UnlistedKeys = Exclude<keyof Manifest, (typeof MANIFEST_KEYS)[number]> | Exclude<keyof NonNullable<Manifest['state']>, (typeof MANIFEST_STATE_KEYS)[number]> | Exclude<keyof NonNullable<Manifest['smallWords']>, (typeof MANIFEST_SMALL_WORDS_KEYS)[number]>;
export const MANIFEST_KEYS_ARE_LISTED: [UnlistedKeys] extends [never] ? true : UnlistedKeys = true;

/** What a released library says about itself, in its `library.json`. */
export interface LibraryNote {
  readonly name: string;
  readonly version: string;
  /** The package the library's web code is loaded from, such as `@inregister/release`. */
  readonly package: string;
}

/** A brand setting a brand may leave out. `default` is used for a brand that does not set it. */
export interface OptionalSetting {
  readonly purpose: string;
  readonly default: string;
  /**
   * What kind of value it takes (0129). The door refuses any other (IR536), and a setting with none is refused (IR537).
   * Left out where a scale's step reads the setting: the scale says it, once.
   */
  readonly kind?: SettingKind;
  /** The brand scale a value must name a step of, such as `shadow`. It stands in for a least and a most. */
  readonly scale?: string;
  /** True where the setting is the size of words and neither a step of the size scale nor floored as words, so the check still refuses px in it (0303). */
  readonly words?: true;
  /** The least and most a measured kind takes, such as `0px` and `16px`. */
  readonly least?: string;
  readonly most?: string;
  /** The step a typed length lands on, such as `2px`: it is a whole number of them (0138). A length that points at a setting is held where that setting is written. */
  readonly step?: string;
  /** The words of a `keyword`, or words another kind takes beside its own, such as `auto`. */
  readonly values?: readonly string[];
}

/** What a value may be: an optional setting's own words, or a scale's for every setting its steps read (0129). */
export type KindRule = Pick<OptionalSetting, 'kind' | 'scale' | 'least' | 'most' | 'step' | 'values'>;

export type SettingKind = 'angle' | 'colour' | 'easing' | 'extent' | 'font' | 'gradient' | 'icon-set' | 'image' | 'keyword' | 'length' | 'length-or-share' | 'margin' | 'number' | 'place' | 'shadow' | 'share' | 'stretch' | 'synthesis' | 'time' | 'tracking' | 'weight';

/** A brand scale: an ordered list of step names, the same in every brand (0024). */
export interface Scale {
  readonly purpose: string;
  /** The step names, in order. A number step is written as a number. */
  readonly steps: readonly (string | number)[];
  /** The brand setting a step reads. `{step}` stands for the step name, so `--space-{step}` is `--space-4` for step 4. */
  readonly reads: string;
  /** What every setting its steps read takes, in the words of an optional setting (0129). A scale with none is refused (IR537). */
  readonly kind?: SettingKind;
  readonly least?: string;
  readonly most?: string;
  /** Words a step takes beside its kind, such as `none` or `auto`. */
  readonly values?: readonly string[];
  /** Block settings that always take this scale, so a card may not give them a list of its own (IR126). A name another block uses for something else, such as `size` or `tone`, is left out. */
  readonly owns?: readonly string[];
  /** A step whose brand setting does not follow `reads`, by step name: `{ "display": "--display-size" }`. */
  readonly settings?: Readonly<Record<string, string>>;
  /** The floors every step of this scale needs, each against a surface. The check refuses a step with no matching floor in `floors.json` (IR511). */
  readonly floors?: readonly ScaleFloor[];
  /** The least size in pixels any step may have in any brand (IR512). */
  readonly minPixels?: number;
  /** When each step is a group of settings, such as `--button-quiet-surface` and `--button-quiet-text`, what each setting adds to the step's name. */
  readonly suffixes?: readonly string[];
  /**
   * Settings a step may also read, each with `{step}` in its name, against the product's own setting whose kind it takes.
   * A step a site adds may leave one out: what is drawn then takes the product's.
   */
  readonly companions?: Readonly<Record<string, string>>;
  /** True when the steps must not shrink: each step's value is at least the one before, in every brand. */
  readonly ramp?: boolean;
  /**
   * What every step's value must be written as, in every brand, so it follows the size of the words it is used with (IR516).
   * `number` is a plain number such as 1.5 (a line height). `em` is a length in em such as 0.05em, or 0 (a letter spacing).
   */
  readonly unit?: 'number' | 'em';
  /** For each block setting that draws this scale: the CSS property its generated class sets, such as `{ "gap": "gap" }`. The names are the settings that always take this scale. */
  readonly css?: Readonly<Record<string, string | Readonly<Record<string, string>>>>;
  /**
   * Only in a customer's own `brands/scales.json`: where a step it adds goes, by the step it comes straight after, such as
   * `{ "body-plus": "body" }`. A step with no place goes on the end. The steps keep that order, so a ramp still grows (IR510).
   */
  readonly after?: Readonly<Record<string, string | number>>;
  /**
   * Only in a customer's own `brands/scales.json`: a step it adds that goes straight before the step named, such as
   * `{ "micro": "small" }`, so a site can have sizes under the first step of a scale (record 0082).
   */
  readonly before?: Readonly<Record<string, string | number>>;
}

/**
 * A floor every step of a scale needs. `on` and `text` may hold `{setting}`, the brand setting the step reads, so
 * `{ "text": "{setting}-text", "on": "{setting}", "min": 4.5 }` asks for `--data-1-text` on `--data-1`.
 * Without `text`, the step's own setting is the text. Without `steps`, every step needs it.
 */
export interface ScaleFloor {
  readonly on: string;
  readonly min: number;
  readonly text?: string;
  readonly steps?: readonly string[];
}

/** An old per-block list of step names and the step each one now means. */
export interface Rename {
  readonly block: string;
  readonly setting: string;
  /** Old value, then the step it is rewritten to. `null` drops the setting. A value is read as text, so `true` is `"true"`. */
  readonly old: Readonly<Record<string, string | number | null>>;
  /** When the old setting was replaced by another, the name of the new one. */
  readonly to?: string;
}

/** `brands/scales.json`. */
export interface ScaleFile {
  readonly scales: Readonly<Record<string, Scale>>;
  readonly renames?: readonly Rename[];
}

/** Something kept off the shared list on purpose, with the reason and what to use in its place. */
export interface LeftOut {
  readonly name: string;
  readonly aliases?: readonly string[];
  /** One or two plain sentences saying why it is left out. */
  readonly reason: string;
  /** One plain sentence saying what to do in its place. */
  readonly instead: string;
  /** Names on the shared list that do the job. */
  readonly use?: readonly string[];
}

/** A rule a brand cannot break: this text must be readable on that surface. */
export interface Floor {
  readonly text: string;
  readonly on: string;
  readonly min: number;
  /** `text` pairs need 4.5 (WCAG 1.4.3). `non-text` pairs, such as an edge, a ring or a fill, need 3 (WCAG 1.4.11). */
  readonly kind?: 'text' | 'non-text';
  /**
   * What to measure instead of a setting of the pair that a brand leaves unset (`initial`), as the block draws it then. A pair
   * with an unset setting that names nothing here is not measured: what it follows has floors of its own.
   */
  readonly unset?: Readonly<Record<string, string>>;
  /**
   * The fill that marks the part where a brand makes `text`, its edge, fully clear. The fill is then measured in the edge's
   * place, at the same least contrast (0296). An edge that is only see-through or pale is measured as it is.
   */
  readonly clear?: string;
  /**
   * With `anything`, `on` is a see-through layer over something the check cannot see, such as a picture (0107). The pair is
   * then measured at the worst of every colour that could be behind it, and the words must be solid.
   */
  readonly behind?: 'anything';
  readonly why: string;
}

export const PLURAL_CASES = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;
export type PluralCase = (typeof PLURAL_CASES)[number];
export type PluralForms = Readonly<Partial<Record<PluralCase, string>>>;
export type Words = Readonly<Record<string, string | PluralForms>>;

/** A call the frontends use, under a name the frontend chose. */
/**
 * A value the site gives when it makes the client, by name. It is never typed into the definition.
 * A setting may be seen by anyone (a base address, a space id). A secret is private (an access token): it may only go in a header.
 */
export type Provided = { readonly $setting: string } | { readonly $secret: string };

/** A header's value: a setting or a secret the site gives, with text put before it, such as "Bearer ". */
export type HeaderValue = Provided & { readonly prefix?: string };

/**
 * An API that is not the app's own backend, such as a content service. It has no backend description, so the check
 * cannot compare a call to it with what it takes and gives; it still checks the call's own shapes against every use.
 */
export interface Api {
  readonly purpose: string;
  /** Where the API is, from a setting the site gives. */
  readonly base: { readonly $setting: string };
  /** Headers every call to this API sends. */
  readonly headers?: Readonly<Record<string, HeaderValue>>;
  /** Where the token on each call comes from (0060). Left out, it is `none`: calls go as they always did, with no gateway. */
  readonly session?: ApiSession;
}

/**
 * Where an API's token comes from (0060). Fixed by the product.
 * `none`: a public API, called straight from the page. `site-token`: one token for the whole site, held by a gateway.
 * `visitor-session`: the visitor's own session, read from the request by the gateway. `provider`: the visitor's session
 * from a sign-in provider, through an adapter registered by name.
 */
export const SESSION_SOURCES = ['none', 'site-token', 'visitor-session', 'provider'] as const;
export type SessionSource = (typeof SESSION_SOURCES)[number];

/** An API's session source and what it needs. No token is ever written here: only the name of a secret the gateway holds. */
export interface ApiSession {
  readonly source: SessionSource;
  /** `site-token` only: the secret the gateway holds, by name. */
  readonly token?: { readonly $secret: string };
  /** `provider` only: the sign-in adapter, registered by name in `providers/`. */
  readonly provider?: string;
  /** The header the gateway puts the token in. Default `authorization`. */
  readonly header?: string;
  /** Text before the token. Default `Bearer `. */
  readonly prefix?: string;
}

/** What a page may need before it is drawn (0060). Fixed by the product. */
export const PAGE_NEEDS = ['signed-in'] as const;
export type PageNeed = (typeof PAGE_NEEDS)[number];

/**
 * A sign-in provider's adapter (0060): a card in `providers/<name>.json`, its code beside it or in a `registerFrom` folder.
 * The code runs only in the gateway, on the site's server, and exports exactly `token`, `refresh` and `signOut`.
 */
export interface ProviderCard {
  readonly name: string;
  readonly kind: 'provider';
  readonly purpose: string;
  /** The code, on the one target an adapter has: `server`. A path relative to the card. */
  readonly targets: Readonly<Record<string, string>>;
  /** The file it was read from, relative to the definition folder. */
  readonly file: string;
  /** Fields the card has that a provider may not set, kept so the check can name them. */
  readonly extra: readonly string[];
}

/** The fields a provider card may have. */
export const PROVIDER_FIELDS = ['name', 'kind', 'purpose', 'targets'] as const;
/** What a provider's code must export, and nothing it must not. */
export const PROVIDER_EXPORTS = ['token', 'refresh', 'signOut'] as const;
/** What a provider may also export: whose a session is, which the gateway hashes before a page sees it (0060). */
export const PROVIDER_OPTIONAL_EXPORTS = ['subject', 'justRenewed'] as const;

/**
 * The header names a call or an API may send (0060, IR655), as an allowlist: a list of what is refused would always
 * miss one. Each is about what is asked, never where the request goes, how it is framed, or which method it really is.
 */
export const ALLOWED_HEADERS: readonly string[] = ['accept', 'accept-language', 'authorization', 'content-type', 'if-none-match', 'if-modified-since', 'user-agent'];
/**
 * An `x-` name the API card lists is allowed too, unless it is one that proxies and frameworks read as the host, the
 * address, the client or the method.
 */
const REFUSED_X_HEADERS: readonly string[] = ['x-host', 'x-original-host', 'x-original-url', 'x-rewrite-url', 'x-http-host-override', 'x-http-method-override', 'x-http-method', 'x-method-override', 'x-forwarded', 'x-real-ip', 'x-client-ip', 'x-cluster-client-ip', 'x-originating-ip', 'x-remote-ip', 'x-remote-addr', 'x-proxyuser-ip', 'x-envoy-original-path'];
const REFUSED_X_PREFIXES: readonly string[] = ['x-forwarded-', 'x-original-', 'x-envoy-', 'x-amz-', 'x-goog-', 'x-ms-', 'x-middleware-', 'x-vercel-', 'x-nf-'];

/** May a call or an API send a header of this name? Case does not matter. */
export function isAllowedHeader(name: string): boolean {
  const lower = name.toLowerCase();
  if (!/^[a-z0-9-]+$/.test(lower)) return false;
  if (ALLOWED_HEADERS.includes(lower)) return true;
  return lower.startsWith('x-') && lower.length > 2 && !REFUSED_X_HEADERS.includes(lower) && !REFUSED_X_PREFIXES.some(prefix => lower.startsWith(prefix));
}

/**
 * A registered step that turns a call's answer into the shape a block draws, such as linked entries or a rich text
 * document. The code is registered by name with the contract layer; the definition says only what it takes and gives.
 */
export interface AnswerMap {
  readonly purpose: string;
  /** The call whose answer it is given. */
  readonly from: string;
  /** What it gives. Its answer is checked against this before a block sees it. */
  readonly shape: Schema;
}

/** A call with a method and a path. `api` names an API in `contract/apis.json`; left out, the call goes to the app's own backend. */
export interface RestBackend {
  readonly method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly path: string;
  readonly api?: string;
  readonly reads?: undefined;
}

/**
 * A call whose method and path say nothing about it, such as a GraphQL one: the card names its API and says whether it only
 * reads. The site's connector for that API knows the rest by the call's name (0096).
 */
export interface NamedBackend {
  readonly api: string;
  /** True when the call only reads, so its answer may be kept. False when it changes something. */
  readonly reads: boolean;
  readonly method?: undefined;
  readonly path?: undefined;
}

/** Does this call only read? A GET does, and so does a call with no method that says so. */
export function isRead(call: { readonly backend: RestBackend | NamedBackend }): boolean {
  return call.backend.method === undefined ? call.backend.reads === true : call.backend.method === 'GET';
}

/** The method and path a call is built with. One that names only its API is its whole input as JSON, to the API's own address. */
export function sentAs(call: { readonly backend: RestBackend | NamedBackend }): { readonly method: string; readonly path: string } {
  return call.backend.method === undefined ? { method: 'POST', path: '' } : { method: call.backend.method, path: call.backend.path };
}

export interface Call {
  readonly purpose: string;
  /** Where the call goes. */
  readonly backend: RestBackend | NamedBackend;
  /** Headers this call sends, each from a setting or a secret the site gives. Added to the API's own. */
  readonly headers?: Readonly<Record<string, HeaderValue>>;
  /** Values the call always sends, such as a content type or an order. A literal, or a setting the site gives. Never a secret. */
  readonly fixed?: Readonly<Record<string, unknown>>;
  readonly takes?: Schema;
  readonly returns: Schema;
  /**
   * The answer is this visitor's own (0060), so sign-out clears it. Calls to an API whose session is `visitor-session` or
   * `provider` are the visitor's without saying so.
   */
  readonly visitor?: boolean;
  /** Seconds an answer counts as new. After that it is still shown, and fetched again in the background when someone asks. Default 30. */
  readonly fresh?: number;
  /** The most, in milliseconds, the call may take before it is given up. Default 10000. */
  readonly wait?: number;
  /**
   * The backend may say this call's data changed (`POST /changed`). `by` lists the fields of what the call takes that pick
   * out an entry; an empty list means only "all of it changed". Only a call that reads may have it.
   *
   * `version` names the field at the top of the answer that holds the version of the data: a whole number, 0 or more, that
   * grows with every change. The backend says the version with each change, and a page whose answer has it already does not
   * ask again (0148).
   */
  readonly changes?: { readonly by: readonly string[]; readonly version: string };
}

/** A named thing a screen can ask for. */
export interface Action {
  readonly purpose: string;
  readonly takes?: Schema;
  /** When the action is carried out by a call. */
  readonly call?: string;
  /**
   * The shared state the action changes: a state path (`session.chosenPlan`) to a value. A value is a literal,
   * `{ "$bind": "args.<name>" }` (what the action was given) or `{ "$bind": "result.<path>" }` (what the call gave back).
   * A list of groups with a `key` may be edited instead (0187): `{ "$put": fields }` adds or replaces an item,
   * `{ "$change": fields }` changes the one with that key, and `{ "$drop": key }` takes it out.
   */
  readonly sets?: Readonly<Record<string, unknown>>;
  /**
   * List edits made as the action's call is sent, before the site answers, such as a `$put` of a waiting note or of a message
   * as sent (0211). Only `$put`, `$change` and `$drop`, only with a `call`, and read from `args.` alone.
   */
  readonly before?: Readonly<Record<string, unknown>>;
  /** List edits made when the action's call fails or is withdrawn, such as a `$change` that says so, on the same terms. */
  readonly failed?: Readonly<Record<string, unknown>>;
  /** The reading calls whose cached answers this action makes out of date, once it has worked. */
  readonly invalidates?: readonly string[];
  /**
   * The field at the top of what the action's call returns that holds the version its change made, a whole number, or a list
   * with the version of every entry it changed. They are the versions the calls in `invalidates` give in the field their
   * `changes.version` names. A page whose answer to one of them was asked for after the action was sent, and has its version
   * already, does not ask again (0148). Needed when `invalidates` names a call with `changes`.
   */
  readonly version?: string;
  /** Other owners' actions to run once this action's own `sets` and `call` have succeeded. */
  readonly runs?: readonly ActionRun[];
  /** What the action's inputs must be: an input's name to the names of constraints, all judged before its call and `sets` (0125). */
  readonly must?: Readonly<Record<string, readonly string[]>>;
}

/** One action to run after another, by name, with what it takes bound the way `sets` binds values. */
export interface ActionRun {
  readonly action: string;
  readonly with?: Readonly<Record<string, unknown>>;
}

export interface StateSlice {
  readonly purpose: string;
  readonly shape: Schema;
  readonly initial: unknown;
  /**
   * How long the value is kept. `page` (the default): until the page is left or reloaded. `tab`: while the browser tab
   * is open, across reloads. `browser`: until the person clears it. A kept value is checked against `shape` when it is
   * read back, and the starting value is used when it does not fit.
   */
  readonly keep?: 'page' | 'tab' | 'browser';
  /** When true, a change in one browser tab reaches the same site's other open tabs. */
  readonly shareAcrossTabs?: boolean;
  /** What the slice's fields must be: a field's name to the names of constraints, judged on every write (0125). */
  readonly must?: Readonly<Record<string, readonly string[]>>;
  /** The value is this visitor's own (0060): sign-out puts it back to `initial` and takes it out of storage. */
  readonly visitor?: boolean;
  /**
   * The fields kept in the page's address (0073), each with its name there. A target with no address ignores it.
   * A page says which slices its address holds.
   */
  readonly address?: Readonly<Record<string, string | AddressName>>;
}

/** A field's name in the address, and for yes or no the words written: `1` and `0` when left out. */
export interface AddressName {
  readonly name: string;
  readonly yes?: string;
  readonly no?: string;
}

/** How long each kind of slice keeps its value. */
export const STATE_KEEPS = ['page', 'tab', 'browser'] as const;

/** The backend's own description of itself. It is outside the product. A stand-in file here. */
export interface BackendDescription {
  readonly paths: Readonly<Record<string, Readonly<Record<string, { readonly takes?: Schema; readonly returns: Schema }>>>>;
}

/**
 * One owner of state: one piece of the app. It declares the slices and actions it provides, by name.
 * Read from `state/<owner>.json`, or, for a definition that has not moved, from the old central files as the owner `app`.
 */
export interface Owner {
  readonly name: string;
  /** The file it was read from, relative to the definition folder. */
  readonly file: string;
  /** True for the owner `app`, made from `contract/state.json` and `contract/actions.json`. */
  readonly legacy?: boolean;
  readonly purpose: string;
  readonly slices: Readonly<Record<string, StateSlice>>;
  readonly actions: Readonly<Record<string, Action>>;
  /** The constraints the owner names (0125). Left out when it has none. */
  readonly constraints?: Readonly<Record<string, Constraint>>;
  /** The module that goes with the owner on each target, relative to the owner's file. Optional. */
  readonly code?: Readonly<Record<string, string>>;
  /** The most, in milliseconds, a caller waits for this owner to activate. */
  readonly wait?: number;
  /** Fields the file has that an owner may not set, kept so the check can name them. */
  readonly extra: readonly string[];
}

/** What an owner's file looks like, in the long or the short form. */
export interface OwnerFile {
  readonly purpose?: string;
  readonly slices?: Readonly<Record<string, unknown>>;
  readonly actions?: Readonly<Record<string, unknown>>;
  readonly constraints?: Readonly<Record<string, unknown>>;
  readonly code?: Readonly<Record<string, string>>;
  readonly wait?: number;
  readonly [other: string]: unknown;
}

/** `state/tiers.json`, as written. Kept loose so the check can say what is wrong with it. */
export interface Tiers {
  /** True when the file exists. */
  readonly present: boolean;
  readonly raw: Readonly<Record<string, unknown>>;
  /** The owners listed as `always`, when the file is well formed. */
  readonly always: readonly string[];
}

/** The contract layer: what the frontends use from the backend, plus shared state and actions. */
export interface Contract {
  readonly calls: Readonly<Record<string, Call>>;
  readonly actions: Readonly<Record<string, Action>>;
  readonly state: Readonly<Record<string, StateSlice>>;
  /** Every owner's constraints by name (0125). Left out when there are none. */
  readonly constraints?: Readonly<Record<string, Constraint>>;
  readonly backend: BackendDescription;
  /** APIs other than the app's own backend, from `contract/apis.json`. */
  readonly apis?: Readonly<Record<string, Api>>;
  /** Maps from an answer to a block's shape, from `contract/maps.json`. */
  readonly maps?: Readonly<Record<string, AnswerMap>>;
}

export type Tokens = Readonly<Record<string, string>>;

/** The whole definition, read from disk. */
export interface Definition {
  readonly root: string;
  readonly manifest: Manifest;
  readonly sharedTokens: Tokens;
  readonly brands: Readonly<Record<string, Tokens>>;
  /** What a brand's side files write (0130): only what differs from the brand. Absent where no brand has a side. */
  readonly sides?: BrandSides;
  /** Set by the check alone, while it measures a brand as a reader who asks for more contrast sees it (0130). */
  readonly moreContrast?: true;
  readonly floors: readonly Floor[];
  /** Every block, composite and page, by name. This is the shared list. */
  readonly entries: Readonly<Record<string, BlockCard | PageCard>>;
  /**
   * Every behaviour, by name (0053): the product's base and a company's own, read from `behaviours/` and from any folder
   * named in `registerFrom`. Left out where a definition was made by hand with none.
   */
  readonly behaviours?: Readonly<Record<string, BehaviourCard>>;
  /** Every variant set (0063), by card name: the named looks a recipe gives a block. Left out where there are none. */
  readonly variants?: Readonly<Record<string, VariantCard>>;
  /** Sign-in adapters, by name (0060), from `providers/` and any `registerFrom` folder. Left out where there are none. */
  readonly providers?: Readonly<Record<string, ProviderCard>>;
  /** The code of each adapter: providerSources[name][target] is the text of the file. A file that is missing has no item. */
  readonly providerSources?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** The code of each behaviour: behaviourSources[name][target] is the text of the file. A file that is missing has no item. */
  readonly behaviourSources?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  readonly words: Readonly<Record<string, Words>>;
  /** The base of words under this definition (0139), by language: the product's, or the copy in its library. */
  readonly wordBase?: Readonly<Record<string, Words>>;
  /** The keys of each language in `words` that came from the base and are in none of the definition's own files. */
  readonly filledWords?: Readonly<Record<string, readonly string[]>>;
  /** content[key][language] */
  readonly content: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  readonly contract: Contract;
  /** The canned answers in `contract/mock/`, by call name: they stand in for a backend and are never part of a release. */
  readonly mocks?: Readonly<Record<string, unknown>>;
  /** Every owner of state, by name. `contract.state` and `contract.actions` hold what they all provide together. */
  readonly owners: Readonly<Record<string, Owner>>;
  /** The registry's own file of tiers. */
  readonly tiers: Tiers;
  /** Named helpers, from `helpers.json`. Empty when the file is not there. */
  readonly helpers: Readonly<Record<string, Helper>>;
  /** Named formatters (0067), from `formatters.json`, the product's and a company's own. Left out where a definition was made by hand with none. */
  readonly formatters?: Readonly<Record<string, Formatter>>;
  /** Things kept off the shared list on purpose, from `left-out.json`. */
  readonly leftOut: readonly LeftOut[];
  /**
   * Settings the application owner locked on compositions, from their own `locks.json` (0053). Absent when there is no file.
   * Written as read: the check says when an entry names nothing real (IR307).
   */
  readonly locks?: Locks;
  /**
   * Word keys the app's own code reads, from `app-words.json`. A key, or a family such as `nav.*`. The check counts them as used,
   * like the words a page asks for. Absent when the file is not there.
   */
  readonly appWords?: readonly string[];
  /** The code that draws each coded entry: sources[entry name][target] is the text of the file. A file that is missing has no item. */
  readonly sources: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /**
   * By coded card, the text of each file its web code imports from the card's own folder, so the check reads an atom's
   * helpers as it reads the atom (0128). Absent when no card imports one.
   */
  readonly codeBeside?: Readonly<Record<string, readonly string[]>>;
  /** The code of each owner of state: ownerSources[owner name][target] is the text of the file. A file that is missing, or whose path leaves the owner's folder, has no item. */
  readonly ownerSources?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** By brand, the optional settings its file does not write, so `brands` holds the shared value or the default for them. */
  readonly filled?: Readonly<Record<string, readonly string[]>>;
  /** Brand settings a brand may leave out, from `brands/optional.json`. Every brand has already been given the shared value, or the default, for each one it left out. */
  readonly optionalSettings: Readonly<Record<string, OptionalSetting>>;
  /** The optional settings described by a released library alone. A library from before 0129 gives them no kind. */
  readonly libraryOptional?: readonly string[];
  /** The scales a released library gives. One from before 0129 gives them no kind. */
  readonly libraryScales?: readonly string[];
  /** Brand scales, from `brands/scales.json`: the library's, then the definition's own steps added to them. */
  readonly scales: Readonly<Record<string, Scale>>;
  /**
   * The steps a site added in its own `brands/scales.json` over a library's scales, by scale. The product's steps are not
   * here. Empty or absent when there is no library: then the definition is the product's own.
   */
  readonly siteSteps?: Readonly<Record<string, readonly (string | number)[]>>;
  /** Old per-block step names and what they mean now. */
  readonly renames: readonly Rename[];
  /** Brand settings the blocks of a released library read. Every brand must set each one. Empty when there is no library. */
  readonly requiredSettings: readonly string[];
  /** The kinds from `brands/kinds.json`: of the settings every brand sets that no scale reads (0129). */
  readonly settingKinds?: Readonly<Record<string, KindRule>>;
  /** Names of the entries that came from a released library. Their code is locked and is not read by the check. */
  readonly locked: readonly string[];
  /**
   * Assets that came from a released library: the names of its fonts, icon sets and images that the definition does not
   * replace with its own, and the hashes of its stored files. They can be used, never removed. Absent with no library.
   */
  readonly lockedAssets?: readonly string[];
  /** The released library this definition is built on, when it names one. */
  readonly library?: LibraryNote;
  /** Every registered icon set, by name: the base set first, then the library's, then the definition's own `assets/`. */
  readonly iconSets: Readonly<Record<string, IconSet>>;
  /** The set whose names are the shared names, and which a brand uses when it does not pick one. */
  readonly baseIconSet: string;
  /** Every registered font, by name: the library's, then the definition's own `assets/`. */
  readonly fonts: Readonly<Record<string, FontAsset>>;
  /** Every stored asset file, by the SHA-256 of its bytes: where it is on disk and how big it is. */
  readonly assetFiles: Readonly<Record<string, AssetFile>>;
  /** Every registered image, by name: the library's, then the definition's own `assets/`. */
  readonly images: Readonly<Record<string, ImageAsset>>;
  /** Problems found while reading, such as two entries with one name. */
  readonly loadProblems: readonly string[];
  /** Files, or parts of a change, that nest more than MOST_NESTED deep (IR182). None of what they hold is in this definition. */
  readonly tooDeep?: readonly string[];
  /**
   * The recipe that gives each block a registry could hand out and does not hold, by the block's name (0062). Only a registry
   * knows it, so it is left out of a definition read from files. IR101 names the recipe from it.
   */
  readonly fromRecipe?: Readonly<Record<string, string>>;
  /**
   * Cards read with a level name from before 0066, and the name they gave, and the definition's own atoms read from the old
   * `blocks/` folder. Each is read as it is today, and the check warns (IR177). Left out where a definition was made by hand.
   */
  readonly oldNames?: { readonly levels: readonly { readonly name: string; readonly level: string; readonly file: string }[]; readonly atomsFolder: boolean };
}

/** One drawing element of an icon: its tag and its attributes, such as `["path", { "d": "M6 6l12 12" }]`. */
export type IconNode = readonly [tag: string, attrs: Readonly<Record<string, string>>];

/**
 * A set of icons, registered as an asset. Icons are lists of drawing elements, never markup, so nothing has to read
 * markup and no script can hide in one. The check holds every element and attribute to a short list.
 */
export interface IconSet {
  readonly name: string;
  readonly kind: 'icon-set';
  /** `line` icons are drawn as a line the width of the brand's `--icon-line`; `fill` icons are filled. */
  readonly style: 'line' | 'fill';
  readonly viewBox: string;
  readonly licence: string;
  /** Each icon by this set's own name. */
  readonly icons: Readonly<Record<string, readonly IconNode[]>>;
  /** A shared name, or an older name, and the icon in this set that stands for it. */
  readonly aliases?: Readonly<Record<string, string>>;
  /** This set's own names of icons that point along the reading direction, so they turn round right to left. */
  readonly flip?: readonly string[];
  /** Where the set was read from, relative to the definition. The base set has none. */
  readonly file?: string;
}

/** A stored asset file. Its name is the SHA-256 of its bytes, so the same bytes are kept once and never change. */
export interface AssetFile {
  /** Where the file is on disk. */
  readonly path: string;
  readonly bytes: number;
}

/** One file of a font: the weights, style, width and characters it covers. */
export interface FontFace {
  /** The SHA-256 of the WOFF2 file, as stored in the asset files. */
  readonly file: string;
  /** One weight, such as `"400"`, or the range a variable font covers, such as `"100 900"`. */
  readonly weight: string;
  readonly style: 'normal' | 'italic';
  /** The widths a variable font covers, such as `"62% 125%"`. */
  readonly stretch?: string;
  /** The characters this file covers, as CSS writes them. A page downloads a file only when its text needs one. */
  readonly unicodeRange?: string;
  /** The script it covers, such as `latin`. The first screen preloads only the `latin` file. */
  readonly subset?: string;
}

/**
 * A font, registered as an asset. Its files are WOFF2 only. A brand uses it by putting its `family` first in a
 * `--font-*` setting; the registry writes the faces, a fallback face matched to its measurements, and what to preload.
 */
export interface FontAsset {
  readonly name: string;
  readonly kind: 'font';
  /** The family name a brand writes in its `--font-*` settings. */
  readonly family: string;
  /** The kind of local font drawn while this one loads, sized to match it so the page does not move. */
  readonly fallback: 'sans' | 'serif' | 'mono';
  /** `swap` (the default) shows text at once in the fallback; `optional` never swaps late, so nothing shifts. */
  readonly display?: 'swap' | 'optional';
  readonly licence: string;
  /** The files. Empty for a font the site loads itself. */
  readonly faces: readonly FontFace[];
  /**
   * `site` for a font the site loads itself, such as with a framework's font loader: the registry knows its family, so a
   * brand may name it without a warning, but it stores no files and writes no faces, fallback or preload for it.
   */
  readonly loaded?: 'site';
  /**
   * For a font the site loads itself: the CSS variable the site's loader sets to the font's real stack, such as
   * `--font-inter`. A brand stack that starts with the family then reads that variable, with the family as its fallback.
   */
  readonly variable?: string;
  /** Where the font was read from, relative to the definition. */
  readonly file?: string;
}

/** One file of an image, and the size it is drawn at: the page keeps room for it, so nothing jumps while it loads. */
export interface ImageVariant {
  /** The SHA-256 of the stored file. */
  readonly file: string;
  readonly width: number;
  readonly height: number;
}

/**
 * An image or a logo, registered as an asset. A page asks for it by `name`, never by address. `variants.default` is
 * what every brand shows; a key that is a brand id replaces it for that brand. It has alt text, as a key of the shared
 * words (so it has every language), or it is `decorative`, so a screen reader skips it. Exactly one of the two.
 */
export interface ImageAsset {
  readonly name: string;
  readonly kind: 'image';
  readonly variants: Readonly<Record<string, ImageVariant>>;
  /** The key of the shared words that says what the picture shows. */
  readonly alt?: string;
  readonly decorative?: boolean;
  readonly licence: string;
  /** Where the image was read from, relative to the definition. */
  readonly file?: string;
}

export function isBind(value: unknown): value is Bind {
  return typeof value === 'object' && value !== null && typeof (value as { $bind?: unknown }).$bind === 'string';
}

/** True when a bind hands on something other than the value it points at: what a helper gives, or the words a formatter writes. */
export function isShaped(bind: Bind): boolean {
  return bind.via !== undefined || bind.as !== undefined;
}

export function isWordRef(value: unknown): value is WordRef {
  return typeof value === 'object' && value !== null && typeof (value as { $word?: unknown }).$word === 'string';
}

export function isPage(card: BlockCard | PageCard): card is PageCard {
  return card.level === 'page';
}

/**
 * Every list of nodes inside a node, each with the name it goes by: one per slot, then `otherwise` when the node has one.
 * Anything that walks a card walks these, so a node drawn only while `when` is false is seen like any other.
 */
export function childLists(node: CompositionNode): [string, readonly CompositionNode[]][] {
  const lists: [string, readonly CompositionNode[]][] = Object.entries(node.slots ?? {}).filter((entry): entry is [string, readonly CompositionNode[]] => Array.isArray(entry[1]));
  if (Array.isArray(node.otherwise)) lists.push(['otherwise', node.otherwise]);
  return lists;
}
