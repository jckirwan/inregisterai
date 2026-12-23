import { readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { drawableTargets, inAtomsFolder, elementExport, isPage, usedNames, ownValue } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { error, quoteList, warning, problemList } from './problem.ts';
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
 * IR715 an atom lists a control in "alsoMakes": no atom may, but the links of the product's rich text (0064, replaced by 0068)
 * IR716 a site's own atom types a look into its code (a length in a look utility or style, a mix with a typed share), not geometry (a warning, #295)
 * IR717 a site's own atom writes a utility class without ir:, which no stylesheet makes (a warning, #295)
 * IR714 an atom does not name the control it makes once and keeps, or names it badly, or a block above atom level names one (0053)
 *
 * IR101 and IR120 (a name that is another name, and a name left out on purpose) are raised in structure.ts.
 */
export function checkRegistry(definition: Definition): Problem[] {
  const out = problemList();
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
      const taken = ownValue(definition.entries, alias);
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
      if (ownValue(definition.entries, name) !== undefined) continue;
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

/** A length typed in a unit a brand setting could give: not a share of the box (%), a grid track (fr) or a plain number. */
const TYPED_LENGTH = /(?<![\w.-])-?\d*\.?\d+(?:px|rem|em|ch|pt)\b/;

/** What a look is, by the kind of setting that gives it, and the utilities a site's own atom uses instead. */
const LOOK_KINDS = {
  space: 'a space step, such as ir:h-ir-3, ir:w-ir-8 or ir:p-ir-2 (steps 0 to 8, the same for m, gap and size)',
  radius: 'a corner setting: ir:rounded-ir-control, ir:rounded-ir-card or ir:rounded-ir-avatar',
  text: 'a type size: ir:text-ir-size-small, ir:text-ir-size-body or ir:text-ir-size-heading',
  tracking: 'a tracking step: ir:tracking-tight, ir:tracking-normal, ir:tracking-wide or ir:tracking-wider',
  leading: 'a leading step: ir:leading-tight, ir:leading-snug, ir:leading-normal or ir:leading-loose',
  shadow: 'a shadow the brand sets, as ir:shadow-(--name-of-the-setting)',
  border: "the brand's rule width, as ir:border-[length:var(--rule-width)]",
  mix: 'a share the brand sets, read with var(), in place of the typed percentage',
} as const;
type LookKind = keyof typeof LOOK_KINDS;

/** The look utilities a length may not be typed into, by their name before `-[`. Insets, moves and grid tracks are geometry. */
function utilityKind(name: string): LookKind | undefined {
  if (/^(?:p[xytrblse]?|m[xytrblse]?|gap(?:-[xy])?|w|h|size|min-w|min-h|max-w|max-h)$/.test(name)) return 'space';
  if (/^rounded(?:-[a-z]+)?$/.test(name)) return 'radius';
  if (name === 'text') return 'text';
  if (name === 'tracking') return 'tracking';
  if (name === 'leading') return 'leading';
  if (name === 'shadow') return 'shadow';
  if (/^border(?:-[xytrblse])?$/.test(name)) return 'border';
  return undefined;
}

/** The look properties of an element's style, by their name in code (`borderRadius`) or in CSS (`border-radius`). */
function styleKind(property: string): LookKind | undefined {
  const name = property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
  if (/^(?:padding|margin)\w*$|^(?:gap|rowGap|columnGap|width|height|minWidth|maxWidth|minHeight|maxHeight)$/.test(name)) return 'space';
  if (/^border\w*Radius$/.test(name)) return 'radius';
  if (name === 'fontSize') return 'text';
  if (name === 'letterSpacing') return 'tracking';
  if (name === 'lineHeight') return 'leading';
  if (name === 'boxShadow') return 'shadow';
  if (/^border\w*Width$|^outlineWidth$/.test(name)) return 'border';
  return undefined;
}

/** The text inside every string in the code: quoted, or a template with its blanks left in. */
function stringsIn(code: string): string[] {
  return [...code.matchAll(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)].map(match => match[2] ?? '');
}

/** The last part of a class, after its variants (`md:`, `ir:`, `hover:`), and the variants before it. */
function splitVariants(token: string): { variants: string[]; utility: string } {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let at = 0; at < token.length; at += 1) {
    const char = token.charAt(at);
    if (char === '[' || char === '(') depth += 1;
    else if (char === ']' || char === ')') depth -= 1;
    else if (char === ':' && depth === 0) {
      parts.push(token.slice(start, at));
      start = at + 1;
    }
  }
  return { variants: parts, utility: token.slice(start) };
}

function typedLooksFound(code: string): { look: string; kind: LookKind }[] {
  const found: { look: string; kind: LookKind }[] = [];
  for (const text of stringsIn(code)) {
    for (const token of text.split(/\s+/)) {
      const match = /^(-?[a-z]+(?:-[a-z]+)*)-\[(.+)\]$/.exec(splitVariants(token).utility);
      const kind = match === null ? undefined : utilityKind((match[1] ?? '').replace(/^-/, ''));
      const value = match?.[2] ?? '';
      if (kind !== undefined && !value.includes('var(') && TYPED_LENGTH.test(value)) found.push({ look: token, kind });
    }
    for (const mix of text.matchAll(/color-mix\(((?:[^()]|\([^()]*\))*)\)/g)) {
      for (const share of (mix[1] ?? '').replace(/var\([^()]*\)/g, '').matchAll(/(?<![\w.-])\d*\.?\d+%/g)) found.push({ look: `color-mix(... ${share[0]} ...)`, kind: 'mix' });
    }
  }
  for (const match of code.matchAll(/\.style\.([a-zA-Z]+)\s*=\s*(['"`])([^'"`]*)\2/g)) {
    const kind = styleKind(match[1] ?? '');
    const value = match[3] ?? '';
    if (kind !== undefined && !value.includes('${') && !value.includes('var(') && TYPED_LENGTH.test(value)) found.push({ look: `${match[1]}: ${value}`, kind });
  }
  for (const match of code.matchAll(/setProperty\(\s*(['"])([a-z-]+)\1\s*,\s*(['"`])([^'"`]*)\3/g)) {
    const kind = styleKind(match[2] ?? '');
    const value = match[4] ?? '';
    if (kind !== undefined && !value.includes('${') && !value.includes('var(') && TYPED_LENGTH.test(value)) found.push({ look: `${match[2]}: ${value}`, kind });
  }
  const seen = new Set<string>();
  return found.filter(item => !seen.has(item.look) && seen.add(item.look));
}

/**
 * Looks typed into a site's own atom (#295): a length in a look utility (`ir:h-[0.75rem]`) or on its style, and a mix with
 * a typed share (`color-mix(... 40% ...)`). Geometry is left alone: a view box, plot margins as plain numbers, shares of the
 * box (`ir:w-[18%]`), grid tracks, insets, moves, and any length that reads a setting with var().
 */
export function typedLooks(code: string): string[] {
  return typedLooksFound(code).map(item => item.look);
}

/** The families of utility Tailwind makes, by the start of their name. A word that is not one of these is not read as a class. */
const UTILITY = /^-?(?:flex|grid|block|inline|hidden|contents|table|flow-root|absolute|relative|fixed|sticky|static|overflow|overscroll|truncate|underline|overline|line-through|no-underline|uppercase|lowercase|capitalize|normal-case|italic|not-italic|sr-only|not-sr-only|items|justify|content|self|place|order|col|row|gap|space|p[xytrblse]?|m[xytrblse]?|w|h|size|min-w|min-h|max-w|max-h|inset|top|right|bottom|left|start|end|z|basis|grow|shrink|text|font|leading|tracking|bg|border|rounded|shadow|ring|outline|opacity|cursor|pointer-events|select|resize|transition|duration|ease|delay|animate|transform|translate|rotate|scale|skew|origin|aspect|object|whitespace|wrap|break|line-clamp|fill|stroke|list|decoration|align|visible|invisible|collapse|isolate|isolation|mix-blend|backdrop|blur|brightness|grayscale|filter|divide|columns|float|clear|box|container|appearance|touch|snap|scroll|will-change|accent|caret)(?:-|$)/;

/**
 * Utility classes a site's own atom writes without `ir:` (#295). A registered atom's classes are built with the product's
 * stylesheet, where every utility starts with `ir:` (0045), so the class makes nothing. Read from where code sets classes:
 * `className`, `classList`, a `class` attribute, and `class="..."` in markup.
 */
export function unmadeClasses(code: string): string[] {
  const lists: string[] = [];
  for (const match of code.matchAll(/\bclassName\s*[+]?=\s*(['"`])((?:(?!\1)[^\\])*)\1/g)) lists.push(match[2] ?? '');
  for (const match of code.matchAll(/classList\.(?:add|remove|toggle|replace)\(([^)]*)\)/g)) lists.push(...stringsIn(match[1] ?? ''));
  for (const match of code.matchAll(/setAttribute\(\s*['"]class['"]\s*,\s*(['"`])((?:(?!\1)[^\\])*)\1/g)) lists.push(match[2] ?? '');
  for (const match of code.matchAll(/\bclass=\\?"([^"\\]*)/g)) lists.push(match[1] ?? '');
  const found: string[] = [];
  for (const token of lists.join(' ').replace(/\$\{[^}]*\}/g, ' ').split(/\s+/)) {
    if (token === '' || token.startsWith('ir-') || token.includes('ir:')) continue;
    const { variants, utility } = splitVariants(token);
    if (variants.some(variant => variant === '')) continue;
    if (UTILITY.test(utility) && !found.includes(token)) found.push(token);
  }
  return found;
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
  button: ['button', 'toggle-button'],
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
  return (ownValue(COVERED, tag) ?? []).filter(name => ownValue(definition.entries, name)?.kind === 'coded');
}

function describe(definition: Definition, name: string): string {
  const purpose = ownValue(definition.entries, name)?.purpose;
  return typeof purpose !== 'string' ? `"${name}"` : `"${name}" (${purpose.replace(/\.$/, '')})`;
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
    const source = ownValue(ownValue(definition.sources, card.name), target);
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
    // A site's own atom (#295): the product's atoms are held to the same by their own tests, and a released one is locked.
    if (target === 'web' && !inAtomsFolder(card.file)) checkOwnLooks(card, code, at, out);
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

/** IR716 and IR717: a site's own atom takes its looks from brand settings, and writes only classes a stylesheet makes. */
function checkOwnLooks(card: Card, code: string, at: string, out: Problem[]): void {
  const looks = typedLooksFound(code);
  if (looks.length > 0) {
    const kinds = [...new Set(looks.map(item => item.kind))];
    out.push(
      warning(
        'IR716',
        `The web code for "${card.name}" types looks in: ${looks.map(item => item.look).join(', ')}. A brand cannot change them.`,
        at,
        `Use ${kinds.map(kind => LOOK_KINDS[kind]).join('; ')}. If no setting fits, add one to every brand file. Geometry, such as a view box, plot margins or a share of the box, may stay.`,
      ),
    );
  }
  const unmade = unmadeClasses(code);
  if (unmade.length > 0) {
    out.push(
      warning(
        'IR717',
        `The web code for "${card.name}" writes the ${unmade.length === 1 ? 'class' : 'classes'} ${unmade.join(', ')}, which no stylesheet makes: a registered atom's classes are built with the product's stylesheet, where every utility starts with ir:.`,
        at,
        `Write ${unmade.map(token => `ir:${token}`).join(', ')}.`,
      ),
    );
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
  if (card.madeFrom === undefined) {
    out.push(
      error(
        'IR703',
        `"${card.name}" is a coded ${card.level}, but its card does not say what it is made from.`,
        card.file,
        'Add "madeFrom" with the names of the blocks its code uses, such as ["heading", "button"]. Use an empty list if it uses none.',
      ),
    );
  }
  const madeFrom = card.madeFrom ?? [];
  for (const name of madeFrom) {
    const part = ownValue(definition.entries, name);
    const at = `${card.file}: madeFrom`;
    if (part === undefined) {
      out.push(error('IR704', `"${card.name}" says it is made from "${name}", which is not in the shared list.`, at, 'Name blocks that exist. A new block must be registered first.'));
    } else if (part.level === 'page' || name === card.name) {
      // A block is made from atoms and other blocks, never a page or itself (0066).
      out.push(error('IR704', `"${card.name}" is a ${card.level} and says it is made from "${name}", which is ${name === card.name ? 'itself' : 'a page'}. A block is made from atoms and other blocks.`, at, 'Name only atoms and blocks here, and never the block itself.'));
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

  const source = ownValue(definition.sources, card.name)?.['web'];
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
    const known = ownValue(definition.entries, name) !== undefined;
    const message = known ? `The web code for "${card.name}" uses "${name}", which is not in its "madeFrom".` : `The web code for "${card.name}" uses "ir-${name}", and no block called "${name}" is in the shared list.`;
    out.push(error('IR710', message, at, known ? `Add "${name}" to "madeFrom" on the card.` : 'Use a block that is in the shared list, and name it in "madeFrom".'));
  }
  for (const name of madeFrom) {
    if (made.blocks.includes(name) || ownValue(definition.entries, name) === undefined) continue;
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

/**
 * The one control an atom may still draw itself (0068): the links inside a document that arrives as one value, which the
 * product's rich text draws in the order they came. They are words of the document, not a control the atom keeps.
 */
const DOCUMENT_LINKS: readonly string[] = ['rich-text'];

function checkAtomElements(definition: Definition, card: Card, out: Problem[]): void {
  const source = ownValue(definition.sources, card.name)?.['web'];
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
        CONTROLS.includes(tag)
          ? `Make it from that block instead: a composition that holds this atom and that block. No atom draws a control it does not keep (0068).`
          : `Make it from that block instead. If this atom must draw a <${tag}> itself, add "alsoMakes": { "${tag}": "why" } to its card, with the reason.`,
      ),
    );
  }
  for (const [tag, why] of Object.entries(card.alsoMakes ?? {})) {
    if (typeof why !== 'string' || why.trim() === '') {
      out.push(error('IR706', `"${card.name}" lists <${tag}> in "alsoMakes" without a reason.`, `${card.file}.alsoMakes`, 'Say in one sentence why this atom must draw the element itself.'));
    } else if (CONTROLS.includes(tag) && !(tag === 'a' && DOCUMENT_LINKS.includes(card.name) && inAtomsFolder(card.file))) {
      out.push(
        error(
          'IR715',
          `"${card.name}" lists <${tag}> in "alsoMakes", but no atom may draw a <${tag}> itself: an atom keeps one control (0053, 0068).`,
          `${card.file}.alsoMakes`,
          `Make it from the block that already is a ${tag}: a composition that holds this atom and that block, as removable-tag and linked-image do. "alsoMakes" is for structural elements such as <p>, <li> or <code>.`,
        ),
      );
    } else if (!made.elements.includes(tag)) {
      out.push(error('IR706', `"${card.name}" lists <${tag}> in "alsoMakes", but its web code never makes one.`, `${card.file}.alsoMakes`, `Take <${tag}> out of "alsoMakes".`));
    }
  }
}

/** The coded blocks that keep an entry from being drawn on a target. */
function missingFor(definition: Definition, name: string, target: string, seen: Set<string> = new Set()): string[] {
  const card = ownValue(definition.entries, name);
  if (card === undefined || seen.has(name)) return [];
  seen.add(name);
  const parts = card.kind === 'coded' ? (card.madeFrom ?? []) : usedNames(card.composition);
  const own = card.kind === 'coded' && ownValue(ownValue(definition.sources, name), target) === undefined ? [name] : [];
  return [...own, ...parts.flatMap(part => missingFor(definition, part, target, seen))];
}

function checkTargets(definition: Definition, out: Problem[]): void {
  const wanted = definition.manifest.targets ?? [];
  if (wanted.length === 0) return;
  const able = drawableTargets(definition);
  for (const page of allCards(definition).filter(isPage)) {
    for (const name of usedNames(page.composition)) {
      if (ownValue(definition.entries, name) === undefined) continue;
      for (const target of wanted) {
        if (ownValue(able, name)?.includes(target) === true) continue;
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
