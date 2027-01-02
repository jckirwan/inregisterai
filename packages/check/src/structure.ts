import { childLists, isActionRef, isBind, isWordRef, screensProblems, isContainerName, isPage, isShaped, leftOutFor, MANIFEST_KEYS, MANIFEST_SMALL_WORDS_KEYS, MANIFEST_STATE_KEYS, PRINT_DEFAULTS, PRINT_USES, SCREENS_USES, provides, STEP_WAIT, STEP_WAITS, stepsOf, validate, ownValue, MOST_NESTED, MANIFEST_FIXED_KEYS, variantKeys, aliasOwners, hasSlot, settingsWith, BREAKPOINT_NAMES } from '@inregister/definition';
import { checkOwnRef, passedLocal } from './own.ts';
import { partsOf } from './reach.ts';
import type { ActionRef, Bind, CompositionNode, Definition, OnRef, Schema } from '@inregister/definition';
import { checkCardFormats, checkChanging, checkLiteralFormat, checkMarks } from './formats.ts';
import { error, plainIssues, problemList, quoteList, quoteNames, warning, IMAGE_LINK_FIX } from './problem.ts';
import type { Problem } from './problem.ts';
import { movedSettingProblem, stepProblem } from './scales.ts';
import { picksFrom } from './picks.ts';
import { checkTogetherRules, handedOnProblems, nodeTogetherProblems, chosenDisabledProblems, togetherProblems, overlappedTargetProblems, windowedTableProblems, propsDomain } from './together.ts';
import { variantSettings } from './variants.ts';
import { allCards, bindShape, walkCard } from './walk.ts';
import type { Card, Scope, Visit } from './walk.ts';
import { closestIn } from './lookup.ts';

/** What the check and the door both say of a file, or a part of a change, that nests too deep. */
export function nestsTooDeep(where: string): Problem {
  return error('IR182', `This nests more than ${MOST_NESTED} deep, counting each list and group inside another, so nothing in it was read.`, where, 'Register the inner parts as blocks of their own and place them by name. A page of ordinary blocks nests about 30 deep.');
}

/**
 * Shared list and structure.
 *
 * IR215 a disabled control with no reason (here, where a page uses it)
 * IR162 an option given a look or a state that the browser's own list cannot show: in a select or a list of suggestions
 * IR100 the definition could not be read cleanly (for example a name in the list twice)
 * IR101 a node uses a block that is not in the shared list
 * IR102 a node has neither `use` nor `outlet`, or both
 * IR103 an entry uses another that it may not hold: a page, or, for an atom, anything (0066: atoms hold nothing, blocks hold
 *       atoms and blocks, pages hold atoms and blocks)
 * IR104 an atom is built out of other entries
 * IR105 a setting given to a block does not fit what the block accepts
 * IR106 a setting the block needs is missing
 * IR107 a node fills a slot the block does not have
 * IR108 `outlet` names a slot the enclosing card does not declare
 * IR109 `on` names an event the block, or a behaviour on it, does not raise
 * IR161 a step says when it acts in a way that cannot be: two waits at once, a wait too short or too long, a press that waits, or
 *       a window that opens or closes late (0134)
 * IR110 `on` asks for an action that does not exist
 * IR111 `each` does not bind to a list, or has no `as`
 * IR112 `when` is not a binding
 * IR113 what is handed to an action does not fit what the action takes
 * IR114, IR115 and IR116 are about formats. They are in formats.ts.
 * IR117 and IR118 are about fields and their labels. They are in fields.ts.
 * IR119 and IR121 are about other names and the left-out list. They are in registry.ts.
 * IR120 a node asks for something that is left out of the shared list on purpose
 * IR123 `container` on a node is not true and not a container name
 * IR134 a coded block with a slot does not say what a framework may do to its children, or says something that is not `stable`, `keyed` or `free`
 * IR135 `inregister.json` has a key the product does not read (a misspelling would otherwise be ignored in silence)
 * IR136 a use of a block breaks a rule of its card's `together`: a setting without the one it needs, or two that fight, such as
 *       `density` and `tap` (0038). A node's own `otherwise`, `enterOn` and `stagger` are held the same way. The one
 *       mechanism for settings on one use; it lives in together.ts (0039)
 * IR180 `fixedAtBuild` in inregister.json is not true, false or a list of blocks that exist (0089)
 * IR139 a card takes `opens` (where a link opens, 0048) but is no link: its web code draws no `<a>`, or a composite hands the
 *       setting to nothing; or `opens` is not `here | new`, or the card has no `newwindowlabel` word to say a new window opens
 * IR140 a node's `print` is not show, hide or only, or a card's `print` is not prints or hidden (0032)
 * IR187 a page marks a place for the site's content (0106) twice, or inside a list
 * IR143 a handle (0053) is not a name, sits on an outlet, or names two parts of one composition
 * IR141 a part boundary (`"part": true`, 0051) is not at the root of a whole part: it sits inside a block that owns what it
 *       holds (a `stable` or `keyed` block of 0022, a list, a term list or a table), or a field reference crosses its edge,
 *       or `part` is not true
 * IR177 a card says a level from before 0066 (molecule, organism or template), or the definition keeps its atoms in the old
 *       `blocks/` folder. Both are read as they are today for this release (a warning); a later release refuses them
 * IR179 two spacers in a row, in one list of a composition (a warning): the room between sections is the brand's rhythm (#296)
 * IR178 a block holds itself, straight or through other blocks, so it could never finish drawing (0066)
 * IR185 a node's `screens` is not a screen size of the product (0100)
 * IR183 a list with the steps look holds something that is not a button (0087)
 * IR144 a node repeated by `each` has no `key`, or its `key` is not a binding, or a node has a `key` and no `each` (0053). The
 *       page drawer keeps each item by its key, so a list that changes keeps the elements, focus and typing of the items that stay
 * IR189 two pages share a route. `:id`, `[id]` and `{id}` are one parameter, whatever it is called
 *
 * For IR101, when the unknown name is another name for a block that exists, the message names that block.
 *
 * IR606 (contract area) is raised here too: a page hands a block data from a call, and the call does not give what the block expects.
 */
export function checkStructure(definition: Definition): Problem[] {
  const out = problemList();
  for (const problem of definition.loadProblems) out.push(error('IR100', `The definition could not be read cleanly: ${problem}.`, 'definition', 'Fix this first. Other results may change once it is fixed.'));
  for (const where of definition.tooDeep ?? []) out.push(nestsTooDeep(where));
  checkManifestKeys(definition, out);
  checkFixedAtBuild(definition, out);
  checkScreenWidths(definition, out);
  checkOldNames(definition, out);
  checkPlaces(definition, out);
  checkHoldsItself(definition, out);
  checkRoutes(definition, out);
  const fieldSettings = settingsWith(setting => setting.format === 'field');
  for (const card of allCards(definition)) {
    checkAtom(card, out);
    checkChildren(card, out);
    checkCardFormats(card, out);
    checkTogetherRules(card, out);
    checkCardPrint(card, out);
    checkOpens(definition, card, out);
    checkParts(definition, card, fieldSettings, out);
    checkHandles(card, out);
    checkSpacerRuns(card, out);
    walkCard(definition, card, visit => {
      holdOff(visit.node);
      checkNode(visit, out);
    });
  }
  return out;
}

/**
 * A route as a router would tell it apart: what a parameter is called makes no difference, and neither does a slash at the
 * end. A part that stands for one segment and one that stands for all the rest stay two.
 */
function routeShape(route: string): string {
  const parts = route.split('/').filter(part => part !== '');
  return `/${parts.map(part => (/^(\*+|:.*\*|\[\[?\.\.\..*\]|\{\.\.\..*\})$/.test(part) ? '*' : /^(:.+|\[.+\]|\{.+\})$/.test(part) ? ':' : part)).join('/')}`;
}

/** IR189: two pages that share a route. A visitor at that address could be shown only one of them. */
function checkRoutes(definition: Definition, out: Problem[]): void {
  const taken = new Map<string, { readonly name: string; readonly route: string }>();
  const pages = Object.values(definition.entries)
    .filter(isPage)
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const page of pages) {
    // A page with no route, or one that is not words, is another rule's to say.
    if (typeof page.route !== 'string') continue;
    const shape = routeShape(page.route);
    const first = taken.get(shape);
    if (first === undefined) {
      taken.set(shape, page);
      continue;
    }
    const same = first.route === page.route;
    out.push(
      error(
        'IR189',
        same
          ? `"${page.name}" and "${first.name}" share the route "${page.route}", so only one of them can be shown there.`
          : `"${page.name}" has the route "${page.route}" and "${first.name}" has "${first.route}", which match the same addresses, so only one of them can be shown.`,
        `${page.file}: route`,
        `Give "${page.name}" a route of its own, or take one of the two pages out.`,
      ),
    );
  }
}

/** Two nodes that no screen width shows at once, as `lg` and `max-lg` (0100). */
function neverTogether(one: CompositionNode, two: CompositionNode): boolean {
  const read = (node: CompositionNode): { max: boolean; at: number } | undefined => {
    const given: unknown = node.screens;
    if (typeof given !== 'string') return undefined;
    const max = given.startsWith('max-');
    const at = BREAKPOINT_NAMES.indexOf((max ? given.slice(4) : given) as (typeof BREAKPOINT_NAMES)[number]);
    return at < 0 ? undefined : { max, at };
  };
  const [a, b] = [read(one), read(two)];
  if (a === undefined || b === undefined || a.max === b.max) return false;
  return a.max ? a.at <= b.at : b.at <= a.at;
}

/**
 * IR179 (a warning): two spacers side by side in one list. Each is a legal step, but a run of them copies the room of an old page
 * into structure, and breaks when the content moves (#296). The room between sections is the brand's rhythm: a stack with the
 * sections look. One spacer stays allowed, for a push or a single gap no rhythm gives.
 */
function checkSpacerRuns(card: Card, out: Problem[]): void {
  const walk = (nodes: readonly CompositionNode[], where: string): void => {
    nodes.forEach((node, index) => {
      if (node.use === 'spacer' && index > 0 && nodes[index - 1]?.use === 'spacer' && nodes[index - 2]?.use !== 'spacer' && !neverTogether(node, nodes[index - 1] as CompositionNode)) {
        out.push(
          warning(
            'IR179',
            `"${card.name}" puts two or more spacers in a row.`,
            `${where}[${index - 1}]`,
            'Give the stack around them the sections look, so the room comes from the brand\'s section rhythm, or keep one spacer with the step you mean.',
          ),
        );
      }
      for (const [slot, children] of childLists(node)) walk(children, children === node.otherwise ? `${where}[${index}].otherwise` : `${where}[${index}].slots.${slot}`);
    });
  };
  walk(card.composition ?? [], `${card.file}: composition`);
}

/** What a handle may be: lowercase letters, digits and hyphens, starting with a letter, so the id made from it is plain. */
const HANDLE = /^[a-z][a-z0-9-]*$/;

/**
 * IR143: a handle names one part of its composition (0053). Each composition has its own handles, so the same name in two
 * compositions is fine; within one, a name is used once, or a pointer at it could not find one id. Only a placed block may
 * carry one: an outlet draws what the page hands in, which the page names itself.
 */
function checkHandles(card: Card, out: Problem[]): void {
  const seen = new Set<string>();
  const walk = (nodes: readonly CompositionNode[], where: string): void => {
    nodes.forEach((node, index) => {
      const here = `${where}[${index}]`;
      const handle: unknown = node.handle;
      if (handle !== undefined) {
        const at = `${here}.handle`;
        if (typeof handle !== 'string' || !HANDLE.test(handle)) {
          out.push(error('IR143', `"${card.name}" gives a part the handle ${JSON.stringify(handle)}, which is not a name.`, at, 'Write the handle in lowercase letters, digits and hyphens, starting with a letter, such as "title".'));
        } else if (node.use === undefined) {
          out.push(error('IR143', `"${card.name}" puts the handle "${handle}" on an outlet.`, at, "Put the handle on a placed block. An outlet draws what the page hands in, which is the page's own to name."));
        } else if (seen.has(handle)) {
          out.push(error('IR143', `"${card.name}" names two parts "${handle}". A handle names one part of its composition, so a pointer at it finds one id.`, at, `Give one of them another handle, such as "${handle}-2", and point at each by its own name.`));
        } else seen.add(handle);
      }
      for (const [slot, children] of childLists(node)) walk(children, children === node.otherwise ? `${here}.otherwise` : `${here}.slots.${slot}`);
    });
  };
  walk(card.composition ?? [], `${card.file}: composition`);
}

/** Blocks that own what they hold by name, beside the `stable` and `keyed` ones (0022, 0051). */
const OWNERS_BY_NAME = new Set(['list', 'term-list', 'table']);

/** A setting that points at a field, and the part it sits in (`''` outside every part). */
interface PartPlaced {
  readonly key: string;
  readonly shown: string;
  readonly block: string;
  readonly where: string;
  readonly part: string;
}

/**
 * IR141: a part boundary sits only at the root of a whole part (0051). A part is drawn in a shadow root of its own, so a
 * boundary inside a block that owns what it holds would split the owner from its items, controls, cells or panels: the
 * reasons 0022 refused a shadow root per block. A field and the label, hint or error that points at it must be on the same
 * side of every edge, or the browser cannot tie them together.
 */
function checkParts(definition: Definition, card: Card, fieldSettings: ReturnType<typeof settingsWith>, out: Problem[]): void {
  /** The parts each field sits in, by what the field is called. */
  const fields = new Map<string, Set<string>>();
  const pointers: PartPlaced[] = [];
  const keyOf = (value: unknown): { key: string; shown: string } => (isBind(value) ? { key: `bind:${value.$bind}`, shown: value.$bind } : { key: `value:${String(value)}`, shown: String(value) });
  const walk = (nodes: readonly CompositionNode[], where: string, owner: string | undefined, part: string): void => {
    nodes.forEach((node, index) => {
      const here = `${where}[${index}]`;
      let inside = part;
      if (node.part !== undefined) {
        if (node.part !== true) out.push(error('IR141', `"${card.name}" gives "part" the value ${JSON.stringify(node.part)}. A part is marked with true, or not at all.`, `${here}.part`, 'Write "part": true, or take it off.'));
        else if (owner !== undefined) {
          out.push(
            error(
              'IR141',
              `"${card.name}" puts a part boundary inside "${owner}", which owns what it holds. A shadow root there would split "${owner}" from it: a screen reader, a label and the browser would no longer see them together.`,
              here,
              `Move "part": true up to a node that holds the whole "${owner}", or take it off.`,
            ),
          );
        }
        if (node.part === true) inside = here;
      }
      const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
      if (used !== undefined) {
        const settings = used.props?.properties ?? {};
        const given: Readonly<Record<string, unknown>> = node.props ?? {};
        if ('field' in settings && given['field'] !== undefined) {
          const { key } = keyOf(given['field']);
          fields.set(key, (fields.get(key) ?? new Set()).add(inside));
        }
        for (const name of fieldSettings(used)) {
          if (ownValue(given, name) !== undefined) pointers.push({ ...keyOf(ownValue(given, name)), block: used.name, where: `${here}.props.${name}`, part: inside });
        }
      }
      const owns = used !== undefined && used.kind === 'coded' && (used.children === 'stable' || used.children === 'keyed' || OWNERS_BY_NAME.has(used.name));
      const below = owns ? used.name : owner;
      for (const [slot, children] of childLists(node)) walk(children, children === node.otherwise ? `${here}.otherwise` : `${here}.slots.${slot}`, below, inside);
    });
  };
  walk(card.composition ?? [], `${card.file}: composition`, undefined, '');
  for (const pointer of pointers) {
    const parts = fields.get(pointer.key);
    if (parts === undefined || parts.has(pointer.part)) continue;
    out.push(
      error(
        'IR141',
        `"${card.name}" points "${pointer.block}" at the field "${pointer.shown}" across the edge of a part. The two are drawn in two roots, so the browser cannot tie them together.`,
        pointer.where,
        `Put "${pointer.block}" and the field "${pointer.shown}" inside the same part, or both outside it.`,
      ),
    );
  }
}

/**
 * IR139: `opens` is one shared setting, on blocks that draw a link and on no others (0048). A coded block's web code must draw
 * an `<a>`; a composite must hand the setting on to a block inside it. It takes `here | new`, and the card has the words
 * that tell a person a new window opens.
 */
function checkOpens(definition: Definition, card: Card, out: Problem[]): void {
  const shape = card.props?.properties?.['opens'];
  if (shape === undefined) return;
  const at = `${card.file}: props.opens`;
  const values = Array.isArray(shape.enum) ? [...shape.enum].map(String).sort() : [];
  if (values.join('|') !== 'here|new') {
    out.push(error('IR139', `"${card.name}" takes "opens" with values other than "here" and "new".`, at, 'Write "opens?": { "enum": ["here", "new"] }, the same on every block that draws a link.'));
  }
  if (card.text?.['newwindowlabel'] === undefined) {
    out.push(error('IR139', `"${card.name}" takes "opens" but has no "newwindowlabel" word, so a new window could not be told.`, `${card.file}: text`, 'Add the word "newwindowlabel", not required, and a "together" rule: { "if": { "opens": "new" }, "needs": "newwindowlabel" }.'));
  }
  const source = card.kind === 'coded' ? ownValue(definition.sources, card.name)?.['web'] : undefined;
  // A released library's code is locked and not read again (empty here), so only code that is read is held.
  const drawsLink = source === undefined || source === '' ? true : /(?:inner|createElement)\(\s*['"]a['"]\s*\)/.test(source);
  const handsOn = card.kind === 'coded' || JSON.stringify(card.composition ?? []).includes('props.opens');
  if (!drawsLink || !handsOn) {
    out.push(error('IR139', `"${card.name}" takes "opens", but it draws no link, so there is nothing to open in a new window.`, at, `Take "opens" off "${card.name}". Only a block that draws a link (link, outside-link, or a composition over one, such as linked-image) takes it${card.kind === 'coded' ? '' : ', and a composite that takes it hands it on with { "$bind": "props.opens" }'}.`));
  }
}

/** IR135: every key in `inregister.json`, and in its `state`, is one the product reads. */
function checkManifestKeys(definition: Definition, out: Problem[]): void {
  const unknown = (where: string, value: unknown, known: readonly string[]): void => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return;
    for (const key of Object.keys(value)) {
      if (known.includes(key)) continue;
      const close = closestIn(definition, key, known);
      const path = where === '' ? key : `${where}.${key}`;
      out.push(
        error(
          'IR135',
          `inregister.json has the key "${path}", which the product does not read.`,
          `inregister.json: ${path}`,
          `${close[0] === undefined ? '' : `Did you mean "${close[0]}"? `}The keys it may have${where === '' ? '' : ` in "${where}"`} are ${quoteList(known)}.`,
        ),
      );
    }
  };
  unknown('', definition.manifest, MANIFEST_KEYS);
  unknown('state', definition.manifest.state, MANIFEST_STATE_KEYS);
  unknown('smallWords', definition.manifest.smallWords, MANIFEST_SMALL_WORDS_KEYS);
  unknown('fixedAtBuild', definition.manifest.fixedAtBuild, MANIFEST_FIXED_KEYS);
}

/** IR388 to IR390: `screens` moves the screen steps (0220), so each is a step there is, a width in rem, and wider than the one before. */
function checkScreenWidths(definition: Definition, out: Problem[]): void {
  const codes = { shape: 'IR388', width: 'IR389', order: 'IR390' } as const;
  for (const problem of screensProblems(definition.manifest.screens)) {
    out.push(error(codes[problem.kind], `In inregister.json, ${problem.message}`, `inregister.json: screens${problem.step === undefined ? '' : `.${problem.step}`}`, problem.fix));
  }
}

/** IR180: `fixedAtBuild` is true, false or `{ "keep": [names of blocks] }` (0089), so a name kept is one that exists. */
function checkFixedAtBuild(definition: Definition, out: Problem[]): void {
  const chosen: unknown = definition.manifest.fixedAtBuild;
  if (chosen === undefined || typeof chosen === 'boolean') return;
  const where = 'inregister.json: fixedAtBuild';
  const keep = typeof chosen === 'object' && chosen !== null && !Array.isArray(chosen) ? ((chosen as { keep?: unknown }).keep ?? []) : undefined;
  if (!Array.isArray(keep) || keep.some(name => typeof name !== 'string')) {
    out.push(error('IR180', '"fixedAtBuild" in inregister.json is not true, false or a list of blocks to keep.', where, 'Write true, or { "keep": ["switch"] } to name blocks your own code places.'));
    return;
  }
  for (const name of keep as string[]) {
    if (Object.hasOwn(definition.entries, name)) continue;
    const close = closestIn(definition, name, definition.entries)[0];
    out.push(error('IR180', `"fixedAtBuild" keeps "${name}", which is not a block here.`, `${where}.keep`, close === undefined ? 'Name a block that exists, or take it out of "keep".' : `Did you mean "${close}"?`));
  }
}

function checkAtom(card: Card, out: Problem[]): void {
  if (card.level !== 'atom') return;
  if (card.kind !== 'composition' && (card.composition ?? []).length === 0) return;
  out.push(
    error(
      'IR104',
      `"${card.name}" is an atom, but it is built out of other blocks.`,
      card.file,
      'An atom is coded and holds no other atom or block. Make this a block, or make it a coded atom with no composition.',
    ),
  );
}

const CHILDREN = ['stable', 'keyed', 'free'] as const;

function checkChildren(card: Card, out: Problem[]): void {
  if (card.kind === 'composition' || (card.slots ?? []).length === 0) return;
  // The file is plain JSON, so the value can be anything, whatever the type says.
  const given: unknown = card.children;
  if (typeof given === 'string' && (CHILDREN as readonly string[]).includes(given)) return;
  out.push(
    error(
      'IR134',
      given === undefined ? `"${card.name}" has a slot but its card does not say what a framework may do to its children.` : `"${card.name}" gives "children" as ${JSON.stringify(given)}, which is not "stable", "keyed" or "free".`,
      `${card.file}.children`,
      `Add "children" to the card with "stable", "keyed" or "free": "free" if the block never moves its children, "keyed" if the page may add, remove and reorder them, "stable" if the block takes a fixed set once.`,
    ),
  );
}

/** A block by its name and the first sentence of its purpose. A purpose may go on to say how it is used, which `find` shows whole. */
export function describe(definition: Definition, name: string): string {
  const purpose = ownValue(definition.entries, name)?.purpose;
  return typeof purpose !== 'string' ? `"${name}"` : `"${name}" (${purpose.split(/\.(?:\s|$)/, 1)[0] ?? ''})`;
}

/** What is asked of the whole list for each name that is not on it, worked out once: a change may ask for many. */
interface Known {
  readonly aliases: ReadonlyMap<string, string>;
  readonly blocks: readonly string[];
}
const knownIn = new WeakMap<Definition, Known>();

function known(definition: Definition): Known {
  let found = knownIn.get(definition);
  if (found === undefined) {
    const blocks = Object.values(definition.entries).filter(entry => entry.level !== 'page').map(entry => entry.name);
    found = { aliases: aliasOwners(definition), blocks };
    knownIn.set(definition, found);
  }
  return found;
}

/** The blocks with the closest names, but for the card that asks. One more is looked for, so leaving that one out still gives three. */
function closestBlocks(definition: Definition, use: string, asking: string): readonly string[] {
  return closestIn(definition, use, known(definition).blocks, 4).filter(name => name !== asking).slice(0, 3);
}

function unknownUse(visit: Visit, use: string): Problem {
  const { definition, card, where } = visit;
  // A block a recipe gives, not registered here yet: name the recipe and how to bring it in.
  const recipe = definition.fromRecipe !== undefined && Object.hasOwn(definition.fromRecipe, use) ? definition.fromRecipe[use] : undefined;
  if (recipe !== undefined) {
    const which = recipe === use ? 'It is a recipe' : `It comes with the recipe "${recipe}"`;
    return error('IR101', `"${card.name}" uses a block called "${use}", which is not in the shared list. ${which}, not registered here yet.`, where, `Call get "${recipe}", then send every card it gives with register, in this same change.`);
  }
  // Another name for something that exists: say which block is meant.
  const real = known(definition).aliases.get(use);
  if (real !== undefined) {
    return error('IR101', `"${card.name}" uses a block called "${use}", which is not in the shared list. "${use}" is another name for "${real}".`, where, `Use ${describe(definition, real)}.`);
  }
  // A name kept off the list on purpose: say why, and what to do in its place.
  const left = leftOutFor(definition, use);
  if (left !== undefined) {
    const named = left.name === use ? `"${use}"` : `"${use}" (another name for "${left.name}")`;
    const blocks = (left.use ?? []).length > 0 ? ` The list has ${(left.use ?? []).map(name => describe(definition, name)).join(', ')}.` : '';
    return error('IR120', `"${card.name}" asks for ${named}, which is left out of the shared list on purpose. ${left.reason}`, where, `${left.instead}${blocks}`);
  }
  const close = closestBlocks(definition, use, card.name);
  const fix =
    close.length > 0
      ? `Use a block that already exists. The closest ${close.length === 1 ? 'is' : 'are'} ${close.map(name => describe(definition, name)).join(', ')}.`
      : 'Use a block from the shared list. If nothing fits, add a new block to the list first.';
  return error('IR101', `"${card.name}" uses a block called "${use}", which is not in the shared list.`, where, fix);
}

function checkNode(visit: Visit, out: Problem[]): void {
  const { definition, card, node, where } = visit;
  out.push(...nodeTogetherProblems(node, where, card.name));
    out.push(...windowedTableProblems(node, where, card.name), ...chosenDisabledProblems(node, where, card.name), ...overlappedTargetProblems(node, where, card.name));
  checkStagger(visit, out);
  const hasUse = typeof node.use === 'string';
  const hasOutlet = typeof node.outlet === 'string';
  if (hasUse === hasOutlet) {
    const message = hasUse ? `A node in "${card.name}" has both "use" and "outlet".` : `A node in "${card.name}" does not say which block to use.`;
    out.push(error('IR102', message, where, 'Give the node either "use" with the name of a block, or "outlet" with the name of a slot. Not both.'));
    return;
  }
  if (node.outlet !== undefined) {
    checkOutlet(visit, node.outlet, out);
    return;
  }
  const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
  if (used === undefined) {
    out.push(unknownUse(visit, node.use ?? ''));
    return;
  }
  checkLevel(visit, used, out);
  checkProps(visit, used, out);
  checkChanging(visit, used, out);
  checkMarks(visit, used, out);
  checkSlots(visit, used, out);
  checkSteps(visit, used, out);
  checkEvents(visit, used, out);
  checkEach(visit, out);
  checkWhen(visit, out);
  checkContainer(visit, out);
  checkPrint(visit, out);
  checkScreens(visit, out);
}

/** IR140: a card says its block `prints` or is `hidden` in print, or says nothing (0032). */
function checkCardPrint(card: Card, out: Problem[]): void {
  // The file is plain JSON, so the value can be anything, whatever the type says.
  const given: unknown = card.print;
  if (given === undefined || (PRINT_DEFAULTS as readonly unknown[]).includes(given)) return;
  out.push(
    error(
      'IR140',
      `"${card.name}" says ${JSON.stringify(given)} about print, which is not one of ${quoteList([...PRINT_DEFAULTS])}.`,
      `${card.file}: print`,
      'Write "print": "hidden" for a control, navigation or an overlay that means nothing on paper, "prints" for content, or leave it out to print (or to follow the blocks it is made from).',
    ),
  );
}

/** IR185: a use names a screen width the product has for `screens`, or says nothing (0100). */
function checkScreens(visit: Visit, out: Problem[]): void {
  const { card, node, where } = visit;
  const given: unknown = node.screens;
  if (given === undefined || (SCREENS_USES as readonly unknown[]).includes(given)) return;
  out.push(
    error(
      'IR185',
      `A use of "${node.use ?? ''}" in "${card.name}" says ${JSON.stringify(given)} about screens, which is not one of ${quoteList([...SCREENS_USES])}.`,
      `${where}.screens`,
      'Write "screens": "lg" to show it from that width up, "max-lg" to show it only below it, or leave it out to show it at every width.',
    ),
  );
}

/** IR140: a use says `show`, `hide` or `only` about print, or says nothing (0032). */
function checkPrint(visit: Visit, out: Problem[]): void {
  const { card, node, where } = visit;
  const given: unknown = node.print;
  if (given === undefined || (PRINT_USES as readonly unknown[]).includes(given)) return;
  out.push(
    error(
      'IR140',
      `A use of "${node.use ?? ''}" in "${card.name}" says ${JSON.stringify(given)} about print, which is not one of ${quoteList([...PRINT_USES])}.`,
      `${where}.print`,
      'Write "print": "hide" to keep it off paper, "only" to show it on paper and never on screen (such as a phone number for the printed page), "show" to print a block its card hides in print (such as a closed drawer), or leave it out so the card decides.',
    ),
  );
}

/** IR105: `stagger` on a node is a step of the brand's stagger scale (0040). */
function checkStagger(visit: Visit, out: Problem[]): void {
  const { definition, card, node, where } = visit;
  if (node.stagger === undefined) return;
  const steps = (definition.scales['stagger']?.steps ?? []).map(String);
  if (steps.includes(String(node.stagger))) return;
  out.push(error('IR105', `A node in "${card.name}" has the stagger "${String(node.stagger)}", which is not a step of the scale "stagger".`, `${where}.stagger`, steps.length > 0 ? `Use one of ${quoteList(steps)}.` : 'Add the scale "stagger" to brands/scales.json first.'));
}

/** `container` is `true` (the nearest container), or a name like Tailwind's `@container/page`. */
function checkContainer(visit: Visit, out: Problem[]): void {
  const { card, node, where } = visit;
  // The file is plain JSON, so the value can be anything, whatever the type says.
  const container: unknown = node.container;
  if (container === undefined || container === true) return;
  if (typeof container === 'string' && isContainerName(container)) return;
  out.push(
    error(
      'IR123',
      `A node in "${card.name}" has the container ${JSON.stringify(container)}, which is not a container name.`,
      `${where}.container`,
      'Use true for a container with no name, or a name of lower-case words joined by "-", such as "page" or "side-panel". Blocks inside follow it with sizes like "@3xl/page:2".',
    ),
  );
}

function checkOutlet(visit: Visit, outlet: string, out: Problem[]): void {
  const slots = visit.card.slots ?? [];
  if (hasSlot(slots, outlet)) return;
  const fix = slots.length > 0 ? `Use one of ${quoteList(slots)}, or add "${outlet}" to the card's slots.` : `Add "${outlet}" to the card's slots.`;
  out.push(error('IR108', `"${visit.card.name}" marks a place for a slot called "${outlet}", but its card does not list that slot.`, visit.where, fix));
}

function checkLevel(visit: Visit, used: Card, out: Problem[]): void {
  const { card, where } = visit;
  // An atom holds nothing (IR104 says so for its card). A block or a page holds atoms and blocks, never a page (0066).
  if (card.level === 'atom' || used.level !== 'page') return;
  out.push(
    error(
      'IR103',
      `"${card.name}" is ${article(card.level)} and uses "${used.name}", which is a page. Nothing may hold a page.`,
      where,
      `${capital(article(card.level))} can use atoms and blocks. To share a frame between pages, make it a block with a slot, such as "main", and let each page fill it.`,
    ),
  );
}

/**
 * IR187: an outlet a page writes itself is a place for the site's own content (0106), and there is one element for it. So
 * the page marks each name once, and never inside a list.
 */
function checkPlaces(definition: Definition, out: Problem[]): void {
  for (const card of allCards(definition)) {
    if (card.level !== 'page') continue;
    const marked = new Set<string>();
    walkCard(definition, card, ({ node, where }) => {
      const name = node.outlet;
      // A walk says where a node is by the lists and nodes round it, so one inside a list is found by its path.
      if (name === undefined) return;
      const repeated = node.each !== undefined || insideList(card.composition, node);
      if (marked.has(name) || repeated) {
        out.push(error('IR187', `"${card.name}" marks the place "${name}" ${repeated ? 'inside a list' : 'twice'}. A place for the site's content is one element.`, where, `Mark "${name}" once, outside any "each". For a second place, give it another name in the page's "slots".`));
      }
      marked.add(name);
    });
  }
}

/** Whether a node sits in a repeated node, at any depth. */
function insideList(nodes: readonly CompositionNode[] | undefined, wanted: CompositionNode, repeated = false): boolean {
  return (nodes ?? []).some(node => {
    const within = repeated || node.each !== undefined;
    if (node === wanted) return within;
    return [...Object.values(node.slots ?? {}), node.otherwise ?? []].some(children => insideList(children, wanted, within));
  });
}

/**
 * IR177: names from before 0066, still read for this release. A card's old level is read as a block; atoms in the old
 * `blocks/` folder are read from there. The fix is a rename, which `bun run format definition` does not make for you.
 */
function checkOldNames(definition: Definition, out: Problem[]): void {
  for (const one of definition.oldNames?.levels ?? []) {
    out.push(
      warning(
        'IR177',
        `"${one.name}" says it is ${article(one.level)}. Since 0066 there are three levels: atom, block and page, so it is read as a block.`,
        `${one.file}: level`,
        `Write "level": "block". The old name is read for this release only; a later release refuses it.`,
      ),
    );
  }
  if (definition.oldNames?.atomsFolder === true) {
    out.push(
      warning(
        'IR177',
        'The definition keeps coded atoms in the folder blocks/. Since 0066 the folder is atoms/, and blocks/ is read for this release only.',
        'blocks/',
        'Move the folder: rename blocks/ to atoms/. The cards and the code they name need no change.',
      ),
    );
  }
}

/**
 * IR178: a block that holds itself, straight or through other blocks. With one level for every composition (0066), a block may
 * hold another block, so the levels no longer stop a loop; this rule does. Each loop is named once, at its first card.
 */
function checkHoldsItself(definition: Definition, out: Problem[]): void {
  const holds = new Map<string, Set<string>>();
  for (const card of allCards(definition)) {
    if (card.kind !== 'composition') continue;
    const used = new Set<string>();
    walkCard(definition, card, visit => {
      if (typeof visit.node.use === 'string') used.add(visit.node.use);
    });
    holds.set(card.name, used);
  }
  const named = new Set<string>();
  const state = new Map<string, 'open' | 'done'>();
  const path: string[] = [];
  const visit = (name: string): void => {
    state.set(name, 'open');
    path.push(name);
    for (const next of holds.get(name) ?? []) {
      if (state.get(next) === 'open') {
        const loop = [...path.slice(path.indexOf(next)), next];
        const key = [...loop.slice(0, -1)].sort().join(' ');
        if (named.has(key)) continue;
        named.add(key);
        const first = ownValue(definition.entries, next);
        out.push(
          error(
            'IR178',
            `"${next}" holds itself: ${loop.map(one => `"${one}"`).join(' holds ')}. It could never finish drawing.`,
            first?.file ?? next,
            loop.length === 2 ? `Take "${next}" out of its own composition.` : `Take "${loop[1] ?? ''}" out of "${next}", or place the parts "${next}" needs from it there directly.`,
          ),
        );
      } else if (state.get(next) === undefined) visit(next);
    }
    path.pop();
    state.set(name, 'done');
  };
  for (const name of holds.keys()) if (state.get(name) === undefined) visit(name);
}

function article(level: string): string {
  return `${/^[aeiou]/.test(level) ? 'an' : 'a'} ${level}`;
}

function capital(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/** IR183: a list with the steps look holds buttons only (0087), written there or asked for by a variant that sets the look. */
function checkSteps(visit: Visit, used: Card, out: Problem[]): void {
  const { definition, card, node, where } = visit;
  if (used.name !== 'list') return;
  const asked = node.props?.['variant'];
  const variant = Object.values(definition.variants ?? {}).flatMap(set => (set.block === 'list' ? variantKeys(set).map((key, at) => ({ key, settings: Object.values(set.variants)[at]?.settings })) : [])).find(one => one.key === asked);
  if ((node.props?.['look'] ?? variant?.settings?.['look']) !== 'steps') return;
  for (const [slot, items] of Object.entries(node.slots ?? {})) {
    items.forEach((item, index) => {
      if (item.use === 'button') return;
      const what = item.use === undefined ? 'an outlet, which could hold anything' : `a "${item.use}"`;
      out.push(error('IR183', `"${card.name}" puts ${what} in a list with the steps look. Each step is a button: only a button gets a number, a ring and a done check.`, `${where}.slots.${slot}[${index}]`, 'Place each step as a "button", with "done" and "donelabel" on a done one. For steps that are only read, use a numbered list with no look.'));
    });
  }
}

/** The settings a page may leave out of a composition. Read by every node of the card, so worked out once for it. */
const optionalIn = new WeakMap<Card, ReadonlySet<string>>();

function optionalSettings(card: Card): ReadonlySet<string> {
  let found = optionalIn.get(card);
  if (found === undefined) {
    const required = new Set(isPage(card) ? [] : (card.props?.required ?? []));
    found = new Set(isPage(card) ? [] : Object.keys(card.props?.properties ?? {}).filter(name => !required.has(name)));
    optionalIn.set(card, found);
  }
  return found;
}

/**
 * A setting that belongs to one part of a composition, written as the composition's own: as `"icon"` for its button, or as
 * `"trigger.icon"` among the long form's `props`, where it goes under `reach`.
 */
function partSettingFix(definition: Definition, used: Card, name: string): string | undefined {
  if (used.kind === 'coded') return undefined;
  const takes = (handle: string, setting: string): boolean => {
    const use = partsOf(used).get(handle)?.use;
    return use !== undefined && ownValue(ownValue(definition.entries, use)?.props?.properties ?? {}, setting) !== undefined;
  };
  const [first = '', second] = name.split('.');
  if (second !== undefined) return takes(first, second) ? `It is a setting of the part "${first}". In the long form it goes under "reach", as "reach": { "${first}": { "${second}": ... } }, not under "props".` : undefined;
  const handle = [...partsOf(used).keys()].find(one => takes(one, name));
  return handle === undefined ? undefined : `To set "${name}" on its part "${handle}", write "${handle}.${name}" beside the other settings (in the long form, "reach": { "${handle}": { "${name}": ... } }).`;
}

/**
 * IR162: the browser draws the list of a select and of suggestions, and shows an option's words only. In a select a disabled
 * option can still say why, after its words. A list of suggestions cannot show that either.
 */
function checkNativeOptions(holder: string, node: CompositionNode, by: string, where: string, out: Problem[]): void {
  for (const [slot, children] of Object.entries(node.slots ?? {})) {
    children.forEach((child, index) => {
      if (child.use !== 'option') return;
      const given = [...['icon', 'size', ...(holder === 'suggestions' ? ['disabled'] : [])].filter(name => Object.hasOwn(child.props ?? {}, name)), ...(child.text?.['description'] === undefined ? [] : ['description'])];
      for (const name of given) {
        out.push(
          error(
            'IR162',
            `"${by}" gives an option in a "${holder}" a "${name}", which the browser's own list does not show.`,
            `${where}.slots.${slot}[${index}]`,
            `Take "${name}" off, or use a list the page draws, such as the recipe "listbox-select" or "combobox".`,
          ),
        );
      }
    });
  }
}

/** Nodes in a `field-group` that is off and says why. Its reason is theirs, so none needs one of its own. */
const offWithReason = new WeakSet<CompositionNode>();

/** Marks what a node holds, when it is such a set or is held by one. A walk meets a node before what it holds. */
function holdOff(node: CompositionNode): void {
  const set = node.use === 'field-group' && node.props?.['disabled'] !== undefined && node.props['disabled'] !== false && node.text?.['reason'] !== undefined;
  if (!set && !offWithReason.has(node)) return;
  for (const [, children] of childLists(node)) for (const child of children) offWithReason.add(child);
}

/** Settings that took a new name, by block: the old one is refused, and the fix says the new one. */
const RENAMED: Readonly<Record<string, Readonly<Record<string, string>>>> = { 'segment-field': { end: 'endvalue' } };

function checkProps(visit: Visit, used: Card, out: Problem[]): void {
  const { card, node, where } = visit;
  const known = used.props?.properties ?? {};
  const given = node.props ?? {};
  for (const [name, value] of Object.entries(given)) {
    const wanted = ownValue(known, name);
    const at = `${where}.props.${name}`;
    if (wanted === undefined) {
      const local = passedLocal(used, name, card.name, at);
      if (local !== undefined) {
        out.push(local);
        continue;
      }
      const moved = movedSettingProblem(visit.definition, used.name, name, value, at, card.name);
      if (moved !== undefined) {
        out.push(moved);
        continue;
      }
      const onPart = partSettingFix(visit.definition, used, name);
      if (onPart !== undefined) {
        out.push(error('IR105', `"${card.name}" gives "${used.name}" a setting called "${name}", which it does not accept.`, at, onPart));
        continue;
      }
      const names = quoteNames(known);
      const linkSetting = used.name === 'image' && ['fullsize', 'opens', 'newwindowlabel'].includes(name);
      const now = ownValue(ownValue(RENAMED, used.name) ?? {}, name);
      const fix = now !== undefined ? `It is now "${now}". Write "${now}" instead.` : linkSetting ? IMAGE_LINK_FIX : names !== '' ? `"${used.name}" accepts ${names}.` : `"${used.name}" has no settings. Remove this one.`;
      out.push(error('IR105', `"${card.name}" gives "${used.name}" a setting called "${name}", which it does not accept.`, at, fix));
      continue;
    }
    if (isBind(value)) checkBoundProp(visit, used, name, value, wanted, out);
    else checkLiteralProp(visit, used, name, value, wanted, out);
  }
  if ('disabled' in given && given['disabled'] !== false && used.text?.['reason'] !== undefined && node.text?.['reason'] === undefined && !offWithReason.has(node)) {
    out.push(error('IR215', `"${card.name}" uses "${used.name}" as disabled but gives no reason. A person who cannot press it must be told why.`, `${where}.props.disabled`, `Give "${used.name}" a "reason" text, such as the step that has to come first.`));
  }
  // A value bound to a setting of the composition the page may leave out is not known to be given (IR136).
  if (used.name === 'select' || used.name === 'suggestions') checkNativeOptions(used.name, node, card.name, where, out);
  const optional = optionalSettings(card);
  const mayBeLeftOut = (value: unknown): boolean => isBind(value) && !isShaped(value) && value.$bind.startsWith('props.') && !Object.hasOwn(visit.scope.loops, 'props') && optional.has(value.$bind.slice('props.'.length).split('.')[0] ?? '');
  const looksOf = (block: string, asked: unknown): Readonly<Record<string, unknown>> | undefined => variantSettings(visit.definition, block, asked);
  // What a setting of this card can hold, unless a loop here goes by the name "props".
  const outer = isPage(card) || Object.hasOwn(visit.scope.loops, 'props') ? undefined : propsDomain(card);
  out.push(...togetherProblems(used, node, where, card.name, mayBeLeftOut, looksOf(used.name, ownValue(given, 'variant')), outer));
  if (used.composition !== undefined) out.push(...handedOnProblems(visit.definition, used, node, where, card.name, mayBeLeftOut, looksOf, outer));
  for (const name of used.props?.required ?? []) {
    if (Object.hasOwn(given, name)) continue;
    out.push(error('IR106', `"${card.name}" uses "${used.name}" without "${name}", which it needs.`, where, `Give "${used.name}" a value for "${name}".`));
  }
}

/**
 * Holds one value to a setting of a block, by the same rules as a setting on a use of it (IR105, IR125, IR606 and the formats).
 * A handle setting (0053) is checked here, so a setting set through a handle meets every rule a setting on the block meets.
 */
export function checkSettingValue(visit: Visit, used: Card, name: string, value: unknown, wanted: Schema, out: Problem[]): void {
  if (isBind(value)) checkBoundProp(visit, used, name, value, wanted, out);
  else checkLiteralProp(visit, used, name, value, wanted, out);
}

/** Where a bind or a word sits inside a value that is written out, such as "picture.src". The drawer reads neither there. */
function filledInside(value: unknown, at: string): string | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  for (const [key, inner] of Object.entries(value)) {
    const here = Array.isArray(value) ? `${at}[${key}]` : `${at}.${key}`;
    const found = isBind(inner) || isWordRef(inner) ? here : filledInside(inner, here);
    if (found !== undefined) return found;
  }
  return undefined;
}

function checkLiteralProp(visit: Visit, used: Card, name: string, value: unknown, wanted: Schema, out: Problem[]): void {
  // Only a whole setting is filled in when the page is drawn, so a bind deeper in would be accepted and draw nothing.
  const inside = filledInside(value, name);
  if (inside !== undefined) {
    out.push(
      error(
        'IR105',
        `"${visit.card.name}" gives "${used.name}" a "${name}" with "@" or "#" inside it, at "${inside}". Only a whole setting is filled in, so nothing there would be drawn.`,
        `${visit.where}.props.${name}`,
        `Hand "${name}" one whole value: "${name}": "@props.${name}" in a composition that takes it as one setting, or "${name}": "@content.${name}" in a page, with the fields inside it in the content or the call's answer.`,
      ),
    );
    return;
  }
  const step = stepProblem(visit.definition, used.name, name, value, wanted, `${visit.where}.props.${name}`, visit.card.name);
  if (step !== undefined) {
    out.push(step);
    return;
  }
  const issues = validate(value, wanted, name);
  if (issues.length === 0) {
    checkLiteralFormat(visit, used, name, value, wanted, out);
    return;
  }
  out.push(
    error(
      'IR105',
      `"${visit.card.name}" gives "${used.name}" a value that does not fit: ${issues.join('; ')}.`,
      `${visit.where}.props.${name}`,
      wanted.scale === undefined ? `Give "${name}" a value that "${used.name}" accepts.` : `Use one of the steps of the scale "${wanted.scale}": ${(wanted.enum ?? []).map(String).join(', ')}. A step that is missing is added to the scale in brands/scales.json, and every brand then sets it.`,
    ),
  );
}

/**
 * The values a `match` or an `or` writes out, as deep as they are nested. A value read from elsewhere is held by its shape,
 * and an empty one gives the setting nothing.
 */
function writtenAnswers(bind: Bind): readonly unknown[] {
  const names = bind.via === 'match' ? ['then', 'else'] : bind.via === 'or' ? ['else'] : [];
  return names.flatMap(name => {
    const answer: unknown = bind.args?.[name];
    if (isBind(answer)) return writtenAnswers(answer);
    return answer === undefined || answer === null || answer === false || answer === '' ? [] : [answer];
  });
}

function checkBoundProp(visit: Visit, used: Card, name: string, bind: Bind, wanted: Schema, out: Problem[]): void {
  // A step or a listed value written as an answer is held like one written on the setting, or the default is drawn in silence.
  if (wanted.scale !== undefined || wanted.enum !== undefined) {
    const before = out.length;
    for (const answer of writtenAnswers(bind)) {
      // A step is read as text, so "4" draws as 4 does.
      const step = wanted.scale === undefined ? undefined : wanted.enum?.find(one => String(one) === answer);
      checkLiteralProp(visit, used, name, step ?? answer, wanted, out);
    }
    if (out.length > before) return;
  }
  const { card, scope, where } = visit;
  const at = `${where}.props.${name}`;
  const path = bind.$bind;
  const given = bindShape(scope, bind, at, out);
  if (given === undefined) return;
  const issues = provides(given, wanted);
  if (issues.length === 0) return;
  if (isShaped(bind)) {
    const what = bind.via !== undefined ? `what the helper "${bind.via}" gives` : `the words the formatter "${String(bind.as)}" writes`;
    out.push(
      error(
        'IR105',
        `"${card.name}" hands "${used.name}" ${what} as "${name}", but it does not fit: ${plainIssues(issues)}.`,
        at,
        bind.via !== undefined ? `Use a helper that gives what "${used.name}" expects for "${name}", or bind "${name}" to a value with that shape.` : `A formatter gives words, for a block's words. Bind "${name}" to the value itself, and let "${used.name}" show it.`,
      ),
    );
    return;
  }
  const dataItem = isPage(card) && path.startsWith('data.') && !Object.hasOwn(scope.loops, 'data') ? ownValue(card.data, path.split('.')[1] ?? '') : undefined;
  const callName = dataItem?.call;
  if (dataItem?.map !== undefined) {
    out.push(
      error(
        'IR606',
        `"${card.name}" hands "${used.name}" what the map "${dataItem.map}" gives, but it does not fit what "${used.name}" expects: ${plainIssues(issues)}.`,
        at,
        `Make the map "${dataItem.map}" in contract/maps.json give what "${used.name}" needs, or change what "${used.name}" expects.`,
      ),
    );
    return;
  }
  if (callName !== undefined) {
    out.push(
      error(
        'IR606',
        `"${card.name}" hands "${used.name}" the result of the call "${callName}", but that call does not give what "${used.name}" expects: ${plainIssues(issues)}.`,
        at,
        `Make "${callName}" in contract/calls.json return what "${used.name}" needs, or change what "${used.name}" expects.`,
      ),
    );
    return;
  }
  out.push(
    error(
      'IR105',
      `"${card.name}" hands "${used.name}" the value at "${path}" as "${name}", but it does not fit: ${plainIssues(issues)}.`,
      at,
      `Bind "${name}" to a value with the shape "${used.name}" expects.`,
    ),
  );
}

function checkSlots(visit: Visit, used: Card, out: Problem[]): void {
  const slots = used.slots ?? [];
  for (const name of Object.keys(visit.node.slots ?? {})) {
    if (hasSlot(slots, name)) continue;
    const fix = slots.length > 0 ? `"${used.name}" has ${quoteList(slots)}.` : `"${used.name}" cannot hold other blocks. Put them next to it instead.`;
    out.push(error('IR107', `"${visit.card.name}" puts blocks in a slot called "${name}" of "${used.name}", which has no such slot.`, `${visit.where}.slots.${name}`, fix));
  }
}

function checkEvents(visit: Visit, used: Card, out: Problem[]): void {
  const { definition, card, node, where } = visit;
  // The events the behaviours on the node raise are heard the same way as the atom's own (0053).
  const raised = Object.assign({}, ...(node.behaviours ?? []).map(use => ownValue(definition.behaviours, use.use)?.raises ?? {})) as Record<string, Schema>;
  const events = { ...raised, ...used.events };
  for (const [name, written] of Object.entries(node.on ?? {})) {
    const on = `${where}.on.${name}`;
    const carries = ownValue(events, name);
    if (carries === undefined) {
      const names = Object.keys(events);
      const fix = names.length > 0 ? `"${used.name}" raises ${quoteList(names)}.` : `"${used.name}" raises no events. Remove this.`;
      out.push(error('IR109', `"${card.name}" listens for "${name}" on "${used.name}", which does not raise it.`, on, fix));
    }
    // Several steps run in order; each is held to the rules it would meet on its own, and named by its place in the list.
    const list = Array.isArray(written);
    if (list && written.length === 0) {
      out.push(error('IR160', `"${card.name}" gives "${name}" on "${used.name}" an empty list of steps, so the event does nothing.`, on, `Give it at least one step, such as ["atoms.send", { "close": "edit" }], or take "on ${name}" away.`));
      continue;
    }
    stepsOf(written).forEach((ref: unknown, index) => {
      const at = list ? `${on}[${index}]` : on;
      if (Array.isArray(ref) || typeof ref !== 'object' || ref === null) {
        out.push(error('IR160', `"${card.name}" writes step ${index + 1} of "${name}" on "${used.name}" as ${Array.isArray(ref) ? 'a list' : JSON.stringify(ref)}, which is not a step.`, at, 'Each step is one action, set, raise, open or close, such as { "action": "atoms.send" } or { "close": "edit" }. Put the steps of one list side by side.'));
        return;
      }
      checkTiming(visit, ref as OnRef, name, at, out);
      checkStep(visit, ref as OnRef, carries, at, out);
    });
  }
}

/** IR161: when a step acts (0134). One wait of a length a person can live with, and never on a press or on a window. */
function checkTiming(visit: Visit, ref: OnRef, event: string, at: string, out: Problem[]): void {
  const by = visit.card.name;
  const waits = STEP_WAITS.filter(key => Object.hasOwn(ref, key));
  const fail = (message: string, where: string, fix: string): void => void out.push(error('IR161', message, where, fix));
  if (Object.hasOwn(ref, 'once') && ref.once !== true) fail(`"${by}" writes "once" as ${JSON.stringify(ref.once)}.`, `${at}.once`, 'Write "once": true, or leave it out.');
  const [wait] = waits;
  if (wait === undefined) return;
  if (waits.length > 1) {
    fail(`"${by}" gives one step ${quoteList(waits)}, and a step has one wait.`, at, 'Keep "debounce" to act once the event is quiet, "throttle" to act at most once in a while, or "delay" to act a while after it.');
    return;
  }
  const time = ref[wait];
  if (typeof time !== 'number' || !Number.isInteger(time) || time < STEP_WAIT.least || time > STEP_WAIT.most) {
    fail(`"${by}" gives "${wait}" as ${JSON.stringify(time)}, which is not a wait of ${STEP_WAIT.least} to ${STEP_WAIT.most} milliseconds.`, `${at}.${wait}`, `Write a whole number of milliseconds from ${STEP_WAIT.least} to ${STEP_WAIT.most}, such as 300 for a search as a person types.`);
  }
  if (event === 'press') fail(`"${by}" makes a press wait with "${wait}". A person who presses must see something happen at once.`, `${at}.${wait}`, `Take "${wait}" out. A button holds itself while its action runs, so a second press sends nothing.`);
  if ('open' in ref || 'close' in ref) fail(`"${by}" ${'open' in ref ? 'opens' : 'closes'} a window late with "${wait}".`, `${at}.${wait}`, `Take "${wait}" out. For something that goes by itself, use the behaviour "timed-dismiss", which waits while a person reads it.`);
}

/** One step of an event: an action, or a step a composition answers itself (0053). */
function checkStep(visit: Visit, ref: OnRef, carries: Schema | undefined, at: string, out: Problem[]): void {
  const { definition, card } = visit;
  checkShortValues(visit, ref, at, out);
  // Setting a local value, raising the composition's own event and asking the overlay stack are not actions (0053).
  if (!isActionRef(ref)) {
    checkOwnRef({ ...visit.scope, ...(carries === undefined ? {} : { event: carries }) }, ref, at, out);
    return;
  }
  const action = ownValue(definition.contract.actions, ref.action);
  if (action === undefined) {
    const close = closestIn(definition, String(ref.action), definition.contract.actions);
    const fix = close.length > 0 ? `Use an action that exists. The closest are ${quoteList(close)}.` : 'Add the action to an owner in state/<owner>.json first.';
    out.push(error('IR110', `"${card.name}" asks for an action called "${String(ref.action)}", which does not exist.`, at, fix));
    return;
  }
  checkArgs({ ...visit.scope, ...(carries === undefined ? {} : { event: carries }) }, ref, action.takes, at, out);
}

/** Where the short form of a bind starts, apart from the names a node's lists give their items. */
const BIND_ROOTS = ['event', 'state', 'local', 'props', 'text', 'content', 'data', 'constraint'];

/**
 * IR321: inside a step written long, `{ "action": ..., "args": ... }`, values are read long, so `"@event.value"` there would be
 * handed over as those letters.
 */
function checkShortValues(visit: Visit, ref: OnRef, at: string, out: Problem[]): void {
  const roots = new Set([...BIND_ROOTS, ...Object.keys(visit.scope.loops)]);
  const look = (value: unknown, where: string): void => {
    if (typeof value === 'string') {
      const path = /^@([A-Za-z][\w-]*)\.[\w.-]+(?: as [\w-]+)?$/.exec(value);
      if (path === null || !roots.has(path[1] as string)) return;
      out.push(error('IR321', `"${visit.card.name}" hands over the letters "${value}", not what they point at. A value inside a step written long is read long.`, where, `Write { "$bind": "${value.slice(1)}" }, or write the step short, as { "the.action": { "name": "${value}" } }.`));
    } else if (typeof value === 'object' && value !== null && !isBind(value)) {
      for (const [name, inner] of Object.entries(value)) look(inner, `${where}.${name}`);
    }
  };
  const step = ref as { args?: unknown; set?: unknown };
  look(step.args ?? {}, `${at}.args`);
  look(step.set ?? {}, `${at}.set`);
}

function checkArgs(scope: Scope, ref: ActionRef, takes: Schema | undefined, at: string, out: Problem[]): void {
  const args = ref.args ?? {};
  const known = takes?.properties ?? {};
  for (const [name, value] of Object.entries(args)) {
    const wanted = ownValue(known, name);
    const given = isBind(value) ? bindShape(scope, value, `${at}.args.${name}`, out) : undefined;
    if (takes === undefined) continue;
    if (wanted === undefined) {
      out.push(error('IR113', `The action "${ref.action}" is handed "${name}", which it does not take.`, `${at}.args.${name}`, `Remove "${name}", or add it to what the action takes.`));
      continue;
    }
    const issues = isBind(value) ? (given === undefined ? [] : provides(given, wanted, name)) : validate(value, wanted, name);
    if (issues.length > 0) {
      out.push(error('IR113', `What is handed to the action "${ref.action}" does not fit: ${plainIssues(issues)}.`, `${at}.args.${name}`, `Hand over a value with the shape the action takes.`));
    }
  }
  for (const name of takes?.required ?? []) {
    if (!Object.hasOwn(args, name)) out.push(error('IR113', `The action "${ref.action}" needs "${name}", but it is not handed over.`, at, `Add "${name}" to the args.`));
  }
}

function checkEach(visit: Visit, out: Problem[]): void {
  const { card, node, outer, where, definition, parent } = visit;
  if (node.each === undefined && node.as === undefined) {
    // A block keyed to an item of the composition whose slot it sits in is that composition's to read (0057, IR352).
    const used = parent?.node.use === undefined ? undefined : ownValue(definition.entries, parent.node.use);
    if (used !== undefined && parent !== undefined && picksFrom(used, parent.slot)) return;
    if (node.key !== undefined) out.push(error('IR144', `A node in "${card.name}" has a "key" but does not repeat.`, `${where}.key`, 'Remove "key", or add "each" and "as" for the list it repeats over.'));
    return;
  }
  if (!isBind(node.each)) {
    out.push(error('IR111', `A node in "${card.name}" has "as" or "each", but "each" does not point at a list.`, where, 'Set "each" to { "$bind": "path to a list" }.'));
    return;
  }
  if (typeof node.as !== 'string' || node.as === '') {
    out.push(error('IR111', `A node in "${card.name}" repeats over "${node.each.$bind}" but does not name each item.`, where, 'Add "as" with a short name for one item, such as "item".'));
  } else checkKey(visit, out);
  const list = bindShape(outer, node.each, `${where}.each`, out);
  if (list !== undefined && list.type !== 'array') {
    out.push(error('IR111', `A node in "${card.name}" repeats over "${node.each.$bind}", which is not a list.`, `${where}.each`, 'Point "each" at a list.'));
  }
}

/** IR144: what tells one item from another, read where the item's own name is known. */
function checkKey(visit: Visit, out: Problem[]): void {
  const { card, node, scope, where } = visit;
  const item = typeof node.as === 'string' && node.as !== '' ? node.as : 'item';
  const list = isBind(node.each) ? node.each.$bind : 'a list';
  const fix = `Add "key" with what tells one item from another, such as { "$bind": "${item}.id" }.`;
  if (node.key === undefined) {
    out.push(error('IR144', `"${card.name}" repeats "${node.use ?? node.outlet ?? 'a node'}" over "${list}" with no key, so an item cannot keep its place when the list changes.`, where, fix));
  } else if (!isBind(node.key)) {
    out.push(error('IR144', `A node in "${card.name}" has a "key" that does not point at a value of each item.`, `${where}.key`, fix));
  } else bindShape(scope, node.key, `${where}.key`, out);
}

function checkWhen(visit: Visit, out: Problem[]): void {
  const { card, node, scope, where } = visit;
  if (node.when === undefined) return;
  if (!isBind(node.when)) {
    out.push(error('IR112', `A node in "${card.name}" has a "when" that does not point at a value.`, `${where}.when`, 'Set "when" to { "$bind": "path to a value" }.'));
    return;
  }
  bindShape(scope, node.when, `${where}.when`, out);
}
