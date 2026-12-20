import { readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { LEVELS, drawableTargets, elementExport, isPage, usedNames } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { error, quoteList, warning } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards } from './walk.ts';
import type { Card } from './walk.ts';

/**
 * The registry: what it takes for a block to be on the shared list.
 *
 * A registration is a card plus the code that draws it on a target. These rules read both.
 * The code is read as text, with patterns. It is not run.
 *
 * IR119 another name (alias) is already a name or another name of something else
 * IR133 a block the definition registers has the name, or another name, of a released block's other name: the definition's block wins (a warning)
 * IR121 something left out on purpose points at a block that is not in the shared list
 * IR701 a coded block names no code that draws it, or the file is not there
 * IR702 the code does not hold the element the registration expects
 * IR703 a coded block above atom level does not say what it is made from
 * IR704 `madeFrom` names something that is not in the shared list, or not at a lower level
 * IR705 `builtOn` names an element that an atom already covers, or a plain wrapper
 * IR706 the code makes a browser element that another atom already covers (an atom may make its own `control` and what it covers itself; any other goes in `alsoMakes`, with a reason)
 * IR707 the code makes an element it has not declared, or in a way that cannot be read
 * IR708 the code has words typed in
 * IR709 the code has a colour typed in
 * IR710 the code uses a block that is not in `madeFrom`
 * IR711 `madeFrom` names a block the code never uses
 * IR713 the code of a coded block sits beside a file with the same name (its card), so an import without an extension can reach the wrong one
 * IR712 a page uses something that a target named in inregister.json cannot draw (a warning)
 * IR715 an atom outside the product's base lists a control in "alsoMakes" (0064)
 * IR714 an atom does not name the control it makes once and keeps, or names it badly, or a block above atom level names one (0053)
 *
 * IR101 and IR120 (a name that is another name, and a name left out on purpose) are raised in structure.ts.
 */
export function checkRegistry(definition: Definition): Problem[] {
  const out: Problem[] = [];
  checkAliases(definition, out);
  checkLeftOut(definition, out);
  for (const card of allCards(definition)) {
    // A block from a released library is locked: its code was checked when the release was made.
    if (card.kind !== 'coded' || definition.locked.includes(card.name)) continue;
    checkCode(definition, card, out);
    checkControl(card, out);
    checkMadeFrom(definition, card, out);
  }
  checkTargets(definition, out);
  return out;
}

function checkAliases(definition: Definition, out: Problem[]): void {
  const owners = new Map<string, string>();
  const locked = new Set(definition.locked);
  for (const card of allCards(definition)) {
    for (const alias of card.aliases ?? []) {
      const at = `${card.file}: aliases`;
      const taken = definition.entries[alias];
      if (taken !== undefined) {
        const same = taken.name === card.name;
        // A released block's other name may be shadowed by a block the definition registers: the definition's block wins.
        if (!same && locked.has(card.name) && !locked.has(taken.name)) {
          out.push(warning('IR133', `"${taken.name}" has the name "${alias}", which is also another name of the released block "${card.name}". "${alias}" now leads to "${taken.name}".`, `${taken.file}: name`, `Nothing to fix if you meant it. To reach the released block, use "${card.name}".`));
          continue;
        }
        const message = same ? `"${card.name}" lists its own name as another name.` : `"${card.name}" lists "${alias}" as another name, but "${alias}" is a block in the shared list.`;
        out.push(error('IR119', message, at, `Remove "${alias}" from the other names of "${card.name}". Every name must lead to one block.`));
        continue;
      }
      const earlier = owners.get(alias);
      if (earlier !== undefined) {
        const mixed = locked.has(earlier) !== locked.has(card.name);
        if (mixed) {
          const own = locked.has(card.name) ? earlier : card.name;
          const released = own === card.name ? earlier : card.name;
          out.push(warning('IR133', `"${own}" lists "${alias}" as another name, which is also another name of the released block "${released}". "${alias}" now leads to "${own}".`, at, `Nothing to fix if you meant it. To reach the released block, use "${released}".`));
          owners.set(alias, own);
          continue;
        }
        const who = earlier === card.name ? 'twice' : `and so does "${earlier}"`;
        out.push(error('IR119', `"${card.name}" lists "${alias}" as another name, ${who}.`, at, `Keep "${alias}" on the one block people mean by it, and remove it from the other.`));
        continue;
      }
      owners.set(alias, card.name);
    }
  }
}

function checkLeftOut(definition: Definition, out: Problem[]): void {
  definition.leftOut.forEach((item, index) => {
    for (const name of item.use ?? []) {
      if (definition.entries[name] !== undefined) continue;
      out.push(error('IR121', `"${item.name}" is left out on purpose and says to use "${name}", which is not in the shared list.`, `left-out.json[${index}].use`, `Name a block that exists, or remove "${name}".`));
    }
  });
}

/** Takes comments out of code and keeps the text inside quotes as it is. */
export function withoutComments(source: string): string {
  let out = '';
  let index = 0;
  while (index < source.length) {
    const char = source.charAt(index);
    const two = source.slice(index, index + 2);
    if (two === '//') {
      const end = source.indexOf('\n', index);
      index = end === -1 ? source.length : end;
    } else if (two === '/*') {
      const end = source.indexOf('*/', index + 2);
      index = end === -1 ? source.length : end + 2;
      out += ' ';
    } else if (char === '"' || char === "'" || char === '`') {
      let end = index + 1;
      while (end < source.length && source.charAt(end) !== char) end += source.charAt(end) === '\\' ? 2 : 1;
      out += source.slice(index, end + 1);
      index = end + 1;
    } else {
      out += char;
      index += 1;
    }
  }
  return out;
}

const WORD_PLACES = 'textContent|innerText|ariaLabel|ariaDescription|ariaValueText|ariaRoleDescription|title|alt|placeholder';
const WORD_ATTRIBUTES = 'aria-label|aria-description|aria-valuetext|aria-roledescription|aria-placeholder|title|alt|placeholder|label';
const QUOTED = `(['"\`])((?:\\\\.|(?!\\1)[^\\\\])*)\\1`;

/** The ways code puts words on screen. Each pattern ends with a quoted piece of text. */
const WORD_PATTERNS: readonly RegExp[] = [
  new RegExp(`\\.(?:${WORD_PLACES})\\s*=\\s*${QUOTED}`, 'g'),
  new RegExp(`\\bsetAttribute\\(\\s*['"](?:${WORD_ATTRIBUTES})['"]\\s*,\\s*${QUOTED}`, 'g'),
  new RegExp(`\\b(?:createTextNode|append|prepend|after|before|replaceChildren)\\(\\s*${QUOTED}`, 'g'),
];

/** Words typed into code where they would reach the screen. A blank filled from a value is not words. */
export function typedWords(code: string): string[] {
  const found: string[] = [];
  for (const pattern of WORD_PATTERNS) {
    for (const match of code.matchAll(pattern)) {
      const text = match[2] ?? '';
      if (/\p{L}/u.test(text.replace(/\$\{[^}]*\}/g, ''))) found.push(text);
    }
  }
  return found;
}

/** Colours typed into code. The same patterns the web target's own tests use for the atoms. */
export function typedColours(code: string): string[] {
  return [...new Set(code.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\boklab\(|\bcolor\(/g) ?? [])];
}

/** What a piece of web code makes, as far as patterns can tell. */
export interface Made {
  /** Browser elements, by tag. */
  readonly elements: readonly string[];
  /** Blocks from the shared list, by name. */
  readonly blocks: readonly string[];
  /** Ways of making elements that cannot be read, in plain words. */
  readonly unreadable: readonly string[];
}

const MAKERS = '(?:createElement|inner|wrap)';

export function madeBy(code: string): Made {
  const elements = new Set<string>();
  const blocks = new Set<string>();
  const unreadable = new Set<string>();
  for (const match of code.matchAll(new RegExp(`\\b${MAKERS}\\(\\s*(['"\`])([^'"\`]*)\\1`, 'g'))) {
    const tag = (match[2] ?? '').toLowerCase();
    if (tag.includes('${')) unreadable.add('an element whose name is worked out while the page runs');
    else if (tag.startsWith('ir-')) blocks.add(tag.slice(3));
    else elements.add(tag);
  }
  for (const match of code.matchAll(/\bblockTag\(\s*(['"])([a-z0-9-]+)\1\s*\)/g)) blocks.add(match[2] ?? '');
  if (new RegExp(`\\b${MAKERS}\\(\\s*(?!['"\`]|blockTag\\(\\s*['"])[^)\\s]`).test(code) || /\bblockTag\(\s*(?!['"])[^)\s]/.test(code)) {
    unreadable.add('an element whose name is worked out while the page runs');
  }
  if (/\bcreateElementNS\(/.test(code)) elements.add('svg');
  if (/\b(?:innerHTML|outerHTML|insertAdjacentHTML|setHTMLUnsafe|DOMParser|cloneNode|importNode)\b|document\.write/.test(code)) {
    unreadable.add('markup written as text, or copied from somewhere else');
  }
  return { elements: [...elements], blocks: [...blocks], unreadable: [...unreadable] };
}

/** Elements with no meaning of their own. A registered block may make as many as it likes. */
const PLAIN_WRAPPERS: readonly string[] = ['div', 'span'];

/** The browser elements the atoms are built on, and the atoms that cover each. The first that exists is named. */
const COVERED: Readonly<Record<string, readonly string[]>> = {
  button: ['button', 'icon-button', 'close-button', 'toggle-button'],
  a: ['link', 'skip-link'],
  input: ['text-field', 'checkbox', 'radio', 'switch', 'slider', 'number-field', 'date-field', 'time-field', 'colour-field', 'file-field'],
  select: ['select'],
  option: ['option'],
  datalist: ['suggestions'],
  textarea: ['text-area'],
  label: ['field-label'],
  fieldset: ['field-group'],
  legend: ['field-group'],
  form: ['form'],
  h1: ['heading'],
  h2: ['heading'],
  h3: ['heading'],
  h4: ['heading'],
  h5: ['heading'],
  h6: ['heading'],
  p: ['text'],
  img: ['image'],
  picture: ['image'],
  svg: ['icon'],
  figure: ['figure'],
  figcaption: ['figure'],
  video: ['video'],
  audio: ['audio'],
  hr: ['divider'],
  progress: ['progress'],
  meter: ['meter'],
  output: ['announce'],
  ul: ['list'],
  ol: ['list'],
  li: ['list'],
  dl: ['term-list'],
  dt: ['term-list'],
  dd: ['term-list'],
  blockquote: ['quote'],
  code: ['inline-code'],
  pre: ['code-sample'],
  kbd: ['key'],
  mark: ['highlight'],
  time: ['date-time'],
  table: ['table'],
  caption: ['table'],
  thead: ['table'],
  tbody: ['table'],
  tfoot: ['table'],
  tr: ['table'],
  th: ['table'],
  td: ['table'],
  details: ['disclosure'],
  summary: ['disclosure'],
  section: ['region'],
  nav: ['region'],
  main: ['region'],
  aside: ['region'],
  header: ['region'],
  footer: ['region'],
};

/** The atoms in this definition that cover a browser element. */
function coveredBy(definition: Definition, tag: string): string[] {
  return (COVERED[tag] ?? []).filter(name => definition.entries[name]?.kind === 'coded');
}

function describe(definition: Definition, name: string): string {
  const purpose = definition.entries[name]?.purpose;
  return purpose === undefined ? `"${name}"` : `"${name}" (${purpose.replace(/\.$/, '')})`;
}

/** Files in the code's own folder that share its name without the extension, such as the card `tooltip.json` beside `tooltip.ts`. */
function sameNameBeside(definition: Definition, card: Card, path: string): string[] {
  const file = resolve(definition.root, dirname(card.file), path);
  const stem = basename(file).replace(/\.[^.]*$/, '');
  try {
    return readdirSync(dirname(file)).filter(other => other !== basename(file) && other.replace(/\.[^.]*$/, '') === stem && !statSync(join(dirname(file), other)).isDirectory());
  } catch {
    return [];
  }
}

/** Rules for the code of every coded block: it exists, it holds the element, and it has no words or colours typed in. */
function checkCode(definition: Definition, card: Card, out: Problem[]): void {
  const named = Object.entries(card.targets ?? {});
  if (named.length === 0) {
    out.push(
      error(
        'IR701',
        `"${card.name}" is a coded block, but its card names no code that draws it.`,
        card.file,
        `Add "targets" to the card, such as { "web": "${card.name}/web.ts" }. A registration is the card and the code together.`,
      ),
    );
    return;
  }
  for (const [target, path] of named) {
    const source = definition.sources[card.name]?.[target];
    const at = `${card.file}: targets.${target}`;
    if (source === undefined) {
      out.push(error('IR701', `"${card.name}" names "${path}" as its code for "${target}", but that file is not there.`, at, `Add the file, or fix the path. It is read from the folder the card is in.`));
      continue;
    }
    const twins = sameNameBeside(definition, card, path);
    if (twins.length > 0) {
      out.push(
        error(
          'IR713',
          `The ${target} code for "${card.name}" sits beside ${quoteList(twins)}, which has the same name without its extension. A bundler asked for the code without an extension can pick that file instead, and the block goes missing.`,
          at,
          `Move the code into a folder of its own, such as { "${target}": "${card.name}/${target}.ts" }.`,
        ),
      );
    }
    const code = withoutComments(source);
    if (target === 'web' && !new RegExp(`\\bexport\\s+(?:abstract\\s+)?class\\s+${elementExport(card.name)}\\b`).test(code)) {
      out.push(error('IR702', `The web code for "${card.name}" does not hold an element called "${elementExport(card.name)}".`, at, `Export the element as "export class ${elementExport(card.name)}". The name comes from the card's name.`));
    }
    const words = typedWords(code);
    if (words.length > 0) {
      out.push(
        error(
          'IR708',
          `The ${target} code for "${card.name}" has the words ${quoteList(words)} typed in. No block holds any words.`,
          at,
          'Add a text slot to the card for each piece of text, and show what arrives in it. The page fills the slot from the shared words or from content.',
        ),
      );
    }
    const colours = typedColours(code);
    if (colours.length > 0) {
      out.push(
        error(
          'IR709',
          `The ${target} code for "${card.name}" has a colour typed in: ${colours.join(', ')}.`,
          at,
          'Read a brand setting instead, such as var(--color-surface). If no setting fits, add one to every brand file.',
        ),
      );
    }
  }
}

/**
 * An atom names the element it makes once and keeps (0053), so a behaviour knows where to write. `remakes` lists the
 * settings that choose which element that is, such as a heading's `rank`, and so make it again when they change.
 */
function checkControl(card: Card, out: Problem[]): void {
  // The file is plain JSON, so the values can be anything, whatever the type says.
  const control: unknown = card.control;
  const remakes: unknown = card.remakes;
  const at = `${card.file}.control`;
  if (card.level !== 'atom') {
    if (control !== undefined || remakes !== undefined) {
      out.push(error('IR714', `"${card.name}" is a ${card.level}, but its card names a control.`, at, 'Take "control" and "remakes" off the card. Only an atom names its control: a block above it is made from atoms, which name theirs.'));
    }
    return;
  }
  if (typeof control !== 'string' || !/^(self|[a-z][a-z0-9]*)$/.test(control)) {
    const message = control === undefined ? `"${card.name}" is an atom, but its card does not name the control it makes.` : `"${card.name}" names its control as ${JSON.stringify(control)}, which is not an element name or "self".`;
    out.push(error('IR714', message, at, 'Add "control" to the card: the tag of the one element the atom makes once and keeps, such as "button" or "input", or "self" when the atom draws on its own element.'));
  }
  if (remakes === undefined) return;
  const settings = Object.keys(card.props?.properties ?? {});
  const wrong = Array.isArray(remakes) ? remakes.filter(name => typeof name !== 'string' || !settings.includes(name)) : [remakes];
  if (wrong.length > 0) {
    out.push(error('IR714', `"${card.name}" says ${quoteList(wrong.map(String))} make${wrong.length === 1 ? 's' : ''} its control again, but the card has no such setting.`, `${card.file}.remakes`, `List only settings of "${card.name}" that choose which element its control is.${settings.length === 0 ? '' : ` It has ${quoteList(settings)}.`}`));
  }
}

/** Rules for a coded block above atom level: what it is made from, and what its code may make. */
function checkMadeFrom(definition: Definition, card: Card, out: Problem[]): void {
  if (card.level === 'atom') return checkAtomElements(definition, card, out);
  const lower = LEVELS.slice(0, LEVELS.indexOf(card.level));
  if (card.madeFrom === undefined) {
    out.push(
      error(
        'IR703',
        `"${card.name}" is a coded ${card.level}, but its card does not say what it is made from.`,
        card.file,
        'Add "madeFrom" with the names of the blocks its code uses, such as ["heading", "close-button"]. Use an empty list if it uses none.',
      ),
    );
  }
  const madeFrom = card.madeFrom ?? [];
  for (const name of madeFrom) {
    const part = definition.entries[name];
    const at = `${card.file}: madeFrom`;
    if (part === undefined) {
      out.push(error('IR704', `"${card.name}" says it is made from "${name}", which is not in the shared list.`, at, 'Name blocks that exist. A new block must be registered first.'));
    } else if (LEVELS.indexOf(part.level) >= LEVELS.indexOf(card.level)) {
      out.push(error('IR704', `"${card.name}" is a ${card.level} and says it is made from "${name}", which is a ${part.level}. A block may only be made from smaller blocks.`, at, `Use only ${lower.map(level => `${level}s`).join(' and ')} here, or move "${card.name}" up a level.`));
    }
  }

  const builtOn = card.builtOn;
  if (builtOn !== undefined) {
    const covering = coveredBy(definition, builtOn);
    const at = `${card.file}: builtOn`;
    if (covering.length > 0) {
      out.push(error('IR705', `"${card.name}" says it is built on <${builtOn}>, but ${describe(definition, covering[0] ?? '')} already covers that element.`, at, `Add "${covering[0] ?? ''}" to "madeFrom" and use it. "builtOn" is for the one element that gives the block a surface of its own, such as "dialog".`));
    } else if (PLAIN_WRAPPERS.includes(builtOn) || !/^[a-z][a-z0-9]*$/.test(builtOn)) {
      out.push(error('IR705', `"${card.name}" says it is built on "${builtOn}", which is not an element with a job of its own.`, at, 'Name one browser element, such as "dialog" or "details". Leave "builtOn" out when the block only needs plain wrappers.'));
    }
  }

  const source = definition.sources[card.name]?.['web'];
  if (source === undefined) return;
  const at = `${card.file}: targets.web`;
  const made = madeBy(withoutComments(source));

  for (const tag of made.elements) {
    if (tag === builtOn || PLAIN_WRAPPERS.includes(tag)) continue;
    const covering = coveredBy(definition, tag);
    if (covering.length > 0) {
      out.push(
        error(
          'IR706',
          `The web code for "${card.name}" makes its own <${tag}>. The shared list already has a block for that.`,
          at,
          `Use ${covering.slice(0, 3).map(name => describe(definition, name)).join(', or ')}. Then name it in "madeFrom". A registered block is made from the blocks on the list, not from its own controls.`,
        ),
      );
      continue;
    }
    const allowed = builtOn === undefined ? 'plain wrappers (<div> and <span>)' : `<${builtOn}> and plain wrappers (<div> and <span>)`;
    out.push(error('IR707', `The web code for "${card.name}" makes a <${tag}>, which its card does not declare.`, at, `This block may make ${allowed}. If <${tag}> is the one element it is built on, say so with "builtOn". Otherwise use a block from the list.`));
  }
  for (const what of made.unreadable) {
    out.push(error('IR707', `The web code for "${card.name}" makes ${what}, so the check cannot tell what it draws.`, at, 'Make each element with document.createElement and a name typed in full, so it can be read here.'));
  }

  for (const name of made.blocks) {
    if (madeFrom.includes(name)) continue;
    const known = definition.entries[name] !== undefined;
    const message = known ? `The web code for "${card.name}" uses "${name}", which is not in its "madeFrom".` : `The web code for "${card.name}" uses "ir-${name}", and no block called "${name}" is in the shared list.`;
    out.push(error('IR710', message, at, known ? `Add "${name}" to "madeFrom" on the card.` : 'Use a block that is in the shared list, and name it in "madeFrom".'));
  }
  for (const name of madeFrom) {
    if (made.blocks.includes(name) || definition.entries[name] === undefined) continue;
    out.push(error('IR711', `"${card.name}" says it is made from "${name}", but its web code never uses it.`, `${card.file}: madeFrom`, `Use "${name}" in the code, or remove it from "madeFrom".`));
  }
}

/**
 * An atom draws native elements, since atoms are what the rest is made from. It may make an element it covers itself
 * (a heading makes <h2>) and the control its card names. It may not invent a control that another block already is:
 * a card that must do so says which element and why in `alsoMakes`, as the left-out list does elsewhere.
 */
/** Elements a person operates. A company's atom may not leave one out of the shared list's reach: see 0064. */
const CONTROLS: readonly string[] = ['button', 'a', 'input', 'select', 'textarea', 'summary', 'details'];

function checkAtomElements(definition: Definition, card: Card, out: Problem[]): void {
  const source = definition.sources[card.name]?.['web'];
  if (source === undefined) return;
  const at = `${card.file}: targets.web`;
  const made = madeBy(withoutComments(source));
  const own = new Set<string>([card.control ?? '', ...Object.keys(card.alsoMakes ?? {})]);
  for (const tag of made.elements) {
    if (own.has(tag) || PLAIN_WRAPPERS.includes(tag)) continue;
    const covering = coveredBy(definition, tag);
    if (covering.length === 0 || covering.includes(card.name)) continue;
    out.push(
      error(
        'IR706',
        `The web code for atom "${card.name}" makes its own <${tag}>, which ${quoteList(covering.slice(0, 3))} already ${covering.length === 1 ? 'is' : 'are'}.`,
        at,
        `Make it from that block instead. If this atom must draw a <${tag}> itself, add "alsoMakes": { "${tag}": "why" } to its card, with the reason.`,
      ),
    );
  }
  for (const [tag, why] of Object.entries(card.alsoMakes ?? {})) {
    if (typeof why !== 'string' || why.trim() === '') {
      out.push(error('IR706', `"${card.name}" lists <${tag}> in "alsoMakes" without a reason.`, `${card.file}.alsoMakes`, 'Say in one sentence why this atom must draw the element itself.'));
    } else if (CONTROLS.includes(tag) && !card.file.startsWith('blocks/')) {
      out.push(
        error(
          'IR715',
          `"${card.name}" lists <${tag}> in "alsoMakes", but only the product's own atoms may draw a <${tag}> themselves.`,
          `${card.file}.alsoMakes`,
          `Make it from the block that already is a ${tag}, and name that block in "madeFrom". "alsoMakes" is for structural elements such as <p>, <li> or <code>.`,
        ),
      );
    } else if (!made.elements.includes(tag)) {
      out.push(error('IR706', `"${card.name}" lists <${tag}> in "alsoMakes", but its web code never makes one.`, `${card.file}.alsoMakes`, `Take <${tag}> out of "alsoMakes".`));
    }
  }
}

/** The coded blocks that keep an entry from being drawn on a target. */
function missingFor(definition: Definition, name: string, target: string, seen: Set<string> = new Set()): string[] {
  const card = definition.entries[name];
  if (card === undefined || seen.has(name)) return [];
  seen.add(name);
  const parts = card.kind === 'coded' ? (card.madeFrom ?? []) : usedNames(card.composition);
  const own = card.kind === 'coded' && definition.sources[name]?.[target] === undefined ? [name] : [];
  return [...own, ...parts.flatMap(part => missingFor(definition, part, target, seen))];
}

function checkTargets(definition: Definition, out: Problem[]): void {
  const wanted = definition.manifest.targets ?? [];
  if (wanted.length === 0) return;
  const able = drawableTargets(definition);
  for (const page of allCards(definition).filter(isPage)) {
    for (const name of usedNames(page.composition)) {
      if (definition.entries[name] === undefined) continue;
      for (const target of wanted) {
        if (able[name]?.includes(target) === true) continue;
        const missing = [...new Set(missingFor(definition, name, target))];
        out.push(
          warning(
            'IR712',
            `"${page.name}" uses "${name}", which the "${target}" target cannot draw yet.`,
            page.file,
            `Add code for "${target}" to ${quoteList(missing)}, or take "${target}" out of "targets" in inregister.json.`,
          ),
        );
      }
    }
  }
}
