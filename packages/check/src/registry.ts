import { readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { drawableTargets, inAtomsFolder, elementExport, isPage, usedNames, ownValue } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { error, quoteList, warning, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { describe } from './structure.ts';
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
 * IR706 the code makes a browser element that another atom already covers (an atom may make its own `control` and what it covers itself; any other goes in `alsoMakes`, with a reason)
 * IR707 an atom's code writes or copies markup, or a site's own atom names an element by a value, so what it draws cannot be read (0128)
 * IR708 the code has words typed in
 * IR709 the code has a colour typed in
 * IR713 the code of a coded block sits beside a file with the same name (its card), so an import without an extension can reach the wrong one
 * IR712 a page uses something that a target named in inregister.json cannot draw (a warning)
 * IR715 an atom lists a control in "alsoMakes": no atom may, but the links of the product's rich text (0068) and the button of
 *       its disclosure's heading (0186)
 * IR716 a site's own atom types a look into its code (a length in a look utility or style, a mix with a typed share), not geometry (a warning, #295)
 * IR717 a site's own atom writes a utility class without ir:, which no stylesheet makes (a warning, #295)
 * IR714 an atom does not name the control it makes once and keeps, or names it badly (0053)
 * IR718 an atom's code writes a look as text: cssText, a style attribute or a stylesheet of its own (0128)
 * IR719 a site's own atom names a control that one of the product's atoms already makes (0128)
 * IR720 a coded card above atom level: only atoms are coded (0053, 0128)
 * IR721 an atom's code makes an element of the shared list, an `ir-` element: what joins atoms is a composition (0128)
 * IR722 an atom's code is built on the class of another card, so it draws that atom too (0128)
 * IR723 a site's own atom draws what one of the product's atoms is, or parts of two of them, whatever its `alsoMakes` says (0137)
 *
 * The rules of an atom's code also read the files it imports from its card's own folder (`codeBeside`).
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
    if (card.level !== 'atom') {
      refuseCoded(card, out);
      continue;
    }
    checkControl(card, out);
    checkSecondControl(definition, card, out);
    checkAtomText(definition, card, out);
    checkAtomElements(definition, card, out);
    checkMakesNoAtom(definition, card, out);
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
        // A recipe registered from a folder may arrive with an upgrade under a name the definition already used as another
        // name. The definition's card still passes: the recipe's name leads to the recipe.
        if (!same && fromFolder(definition, taken) && !fromFolder(definition, card) && !locked.has(card.name)) {
          out.push(warning('IR133', `"${card.name}" lists "${alias}" as another name, and "${alias}" is now a block registered from a folder in "registerFrom". "${alias}" leads to that block.`, at, `Remove "${alias}" from the other names of "${card.name}", or take that folder out of "registerFrom".`));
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

/** Whether a card was read from a folder `inregister.json` registers from, as a recipe is. */
function fromFolder(definition: Definition, card: { readonly file: string }): boolean {
  return (definition.manifest.registerFrom ?? []).some(folder => card.file.startsWith(join(relative(definition.root, resolve(definition.root, folder)), '/')));
}

function checkLeftOut(definition: Definition, out: Problem[]): void {
  definition.leftOut.forEach((item, index) => {
    for (const name of item.use ?? []) {
      if (ownValue(definition.entries, name) !== undefined) continue;
      out.push(error('IR121', `"${item.name}" is left out on purpose and says to use "${name}", which is not in the shared list.`, `left-out.json[${index}].use`, `Name a block that exists, or remove "${name}".`));
    }
  });
}

/** How many texts each reading below keeps. The sample has about 70 atoms; a registry that runs for months must not keep every one it saw. */
const KEPT_READINGS = 500;

/**
 * Keeps what a reading of some text gave, since an atom's code is the same from one check to the next and reading it is most
 * of the work. The key is the whole text, so changed code is always read again. The oldest reading goes first.
 */
function keepReading<T>(read: (text: string) => T): (text: string) => T {
  const kept = new Map<string, { readonly value: T }>();
  return text => {
    const had = kept.get(text);
    if (had !== undefined) return had.value;
    const value = read(text);
    if (kept.size >= KEPT_READINGS) kept.delete(kept.keys().next().value as string);
    kept.set(text, { value });
    return value;
  };
}

/** Takes comments out of code and keeps the text inside quotes as it is. */
export const withoutComments = keepReading(readWithoutComments);

function readWithoutComments(source: string): string {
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

/** An element of the shared list that code makes itself. */
export interface Placed {
  readonly tag: string;
  readonly how: string;
}

/** What a piece of web code makes, as far as patterns can tell. */
export interface Made {
  /** Browser elements, by tag. An `ir-` element is an atom or a block, not the browser's, and is listed in `atoms`. */
  readonly elements: readonly string[];
  /** The `ir-` elements the code makes, once each, with how it makes the first. */
  readonly atoms: readonly Placed[];
  /** Ways of making elements that cannot be read, in plain words. */
  readonly unreadable: readonly string[];
  /** The `ir-` elements whose class the code extends, once each. */
  readonly builtOn: readonly string[];
  /** The roles typed into the code, once each. */
  readonly roles: readonly string[];
}

const MAKER_NAMES = 'createElement|inner|wrap';
const MAKERS = `(?:${MAKER_NAMES})`;
const WORKED_OUT = 'an element whose name is worked out while the page runs';
const MARKUP = 'markup written as text, or copied from somewhere else';
const OTHER_NAME = 'an element through another name for createElement';

/** The elements a browser makes with `new`, without createElement. */
const CONSTRUCTED: Readonly<Record<string, string>> = { Image: 'img', Audio: 'audio', Option: 'option' };

/** A type or `?.` between a maker and its call, as in `this.inner<HTMLButtonElement>('button')`, taken out so the call is read. */
const TYPED_CALL = /\b(createElement(?:NS)?|inner|wrap)\s*(?:<[^<>()]*(?:<[^<>()]*>)?>\s*(?:\?\.)?|\?\.)\s*\(/g;

/** createElement handed on rather than called, and the atom's own `inner` and `wrap` the same way. */
const HANDED_ON = /\bcreateElement(?:NS)?\b(?!\s*\()|\bthis\??\.(?:inner|wrap)\b(?!\s*\()/;

/** A class fetched from the browser by a typed element name. */
const FETCHED = `(?:[\\w$]+\\.)*(?:customElements|registry)\\??\\.get\\(\\s*(?:(?<q>['"\`])(?<typed>ir-[^'"\`]*)\\k<q>|blockTag\\(\\s*(?<p>['"\`])(?<named>[a-z0-9-]+)\\k<p>\\s*\\))\\s*\\)`;

/** A name kept for later in the same file: a text that starts `ir-`, or what `blockTag` gives for a typed name. */
const KEPT_TAG = /(?<![\w$])([A-Za-z_$][\w$]*)\s*(?::[^=;()'"`]+)?=\s*(?:blockTag\(\s*(['"`])([a-z0-9-]+)\2\s*\)|(['"`])(ir-[^'"`]*)\4)/g;

/** A call that makes an `ir-` element: its name typed, given by `blockTag`, or kept in a name from the same file. */
const MAKES_BY_NAME = new RegExp(
  `\\b(createElementNS\\(\\s*[^,()]*,|${MAKERS}\\()\\s*(?:(['"\`])([Ii][Rr]-[^'"\`]*)\\2|blockTag\\(\\s*(['"\`])([a-z0-9-]+)\\4\\s*\\)|([A-Za-z_$][\\w$]*(?:\\.[A-Za-z_$][\\w$]*)*)(?=\\s*!?\\s*[),]))`,
  'g',
);

/** Code that turns text into elements. Such markup is already refused (IR707), so it is not read a second time. */
const PARSES_TEXT = /\b(?:innerHTML|outerHTML|insertAdjacentHTML|setHTMLUnsafe|parseHTMLUnsafe|createContextualFragment|DOMParser)\b|document\.write/;

const QUOTED_TEXT = /(['"`])(?:\\.|(?!\1)[^\\])*\1/g;

/**
 * The `ir-` elements code makes, and the code with those calls taken out. Reading one is not making it: a selector,
 * `closest`, `localName`, a type name and a cast are left alone. `names` are the coded cards, whose classes `new` makes.
 */
function placedBy(code: string, names: readonly string[]): { atoms: Placed[]; builtOn: string[]; rest: string } {
  const atoms = new Map<string, string>();
  const add = (tag: string, how: string): void => {
    if (!atoms.has(tag)) atoms.set(tag, how);
  };
  const kept = new Map<string, string>();
  for (const match of code.matchAll(KEPT_TAG)) kept.set(match[1] ?? '', match[3] === undefined ? (match[5] ?? '') : `ir-${match[3]}`);
  const rest = code.replace(MAKES_BY_NAME, (whole: string, call: string, _quote?: string, typed?: string, _other?: string, named?: string, held?: string) => {
    const tag = typed?.toLowerCase() ?? (named !== undefined ? `ir-${named}` : kept.get(held?.split('.').at(-1) ?? ''));
    if (tag === undefined) return whole;
    add(tag, `with ${call.slice(0, call.indexOf('('))}`);
    return '';
  });
  const classes = new Map([['page', 'IrPage'] as const, ...names.map(name => [name, elementExport(name)] as const)].map(([name, made]) => [made, `ir-${name}`]));
  const bare = code.replace(QUOTED_TEXT, '""');
  // A card's class under another name: `import { IrButton as Base }`, or kept in a name of its own.
  for (const match of bare.matchAll(/\b(Ir[A-Za-z0-9]*)\s+as\s+([A-Za-z_$][\w$]*)(?=\s*[,}])|\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:[\w$]+\.)*(Ir[A-Za-z0-9]*)\b(?!\s*[.(])/g)) {
    const tag = classes.get(match[1] ?? match[4] ?? '');
    if (tag !== undefined) classes.set(match[2] ?? match[3] ?? '', tag);
  }
  const builtOn = new Set<string>();
  for (const match of bare.matchAll(/\b(new|extends)\s+(?:[\w$]+\.)*([A-Za-z_$][\w$]*)/g)) {
    const tag = classes.get(match[2] ?? '');
    if (tag === undefined) continue;
    if (match[1] === 'extends') builtOn.add(tag);
    else add(tag, `with new ${match[2]}()`);
  }
  // A class fetched by its element name, then made or built on. Asking only whether it is there makes nothing.
  for (const match of code.matchAll(new RegExp(`\\b(new|extends)\\s*\\(\\s*${FETCHED}`, 'g'))) {
    const tag = match.groups?.['typed'] ?? `ir-${match.groups?.['named'] ?? ''}`;
    if (match[1] === 'extends') builtOn.add(tag);
    else add(tag, 'with customElements.get');
  }
  for (const match of code.matchAll(new RegExp(`\\b(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*\\(?\\s*${FETCHED}`, 'g'))) {
    const name = (match[1] ?? '').replace(/\$/g, '\\$');
    const tag = match.groups?.['typed'] ?? `ir-${match.groups?.['named'] ?? ''}`;
    if (new RegExp(`\\bextends\\s+\\(?\\s*${name}(?![\\w$])`).test(bare)) builtOn.add(tag);
    if (new RegExp(`\\bnew\\s+\\(?\\s*${name}(?![\\w$])`).test(bare)) add(tag, 'with customElements.get');
  }
  if (!PARSES_TEXT.test(code)) {
    // Markup closes an element of the list, or starts with a tag. A sentence that only mentions one is not markup.
    const markup = stringsIn(code).filter(text => /<\/ir-[a-z]/.test(text) || (text.replace(/^(?:\s|\\[nrt])+/, '').startsWith('<') && /<ir-[a-z]/.test(text)));
    for (const text of [...markup, code.replace(QUOTED_TEXT, '""')]) {
      for (const match of text.matchAll(/<(ir-[a-z0-9-]+)(?=[\s/>\\]|$)/g)) add(match[1] ?? '', 'in markup written as text');
    }
  }
  return { atoms: [...atoms].map(([tag, how]) => ({ tag, how })), builtOn: [...builtOn], rest };
}

/** What code makes. `names` are part of what is kept, since the same code can make a class one definition has and another has not. */
export function madeBy(source: string, names: readonly string[] = []): Made {
  return madeByKept(JSON.stringify([source, names]));
}

const madeByKept = keepReading((key): Made => {
  const [source, names] = JSON.parse(key) as [string, string[]];
  return readMadeBy(source, names);
});

function readMadeBy(source: string, names: readonly string[]): Made {
  const { atoms, builtOn, rest: code } = placedBy(source.replace(TYPED_CALL, '$1('), names);
  const elements = new Set<string>();
  const unreadable = new Set<string>();
  for (const match of code.matchAll(new RegExp(`\\b${MAKERS}\\(\\s*(['"\`])([^'"\`]*)\\1`, 'g'))) {
    const tag = (match[2] ?? '').toLowerCase();
    if (tag.includes('${')) unreadable.add(WORKED_OUT);
    else elements.add(tag);
  }
  if (new RegExp(`\\b${MAKERS}\\(\\s*(?!['"\`]|blockTag\\(\\s*['"])[^)\\s]`).test(code) || /\bblockTag\(\s*(?!['"])[^)\s]/.test(code)) {
    unreadable.add(WORKED_OUT);
  }
  if (/\bcreateElementNS\(/.test(code)) elements.add('svg');
  for (const match of code.replace(QUOTED_TEXT, '""').matchAll(/\bnew\s+(?:(?:window|globalThis)\.)?(Image|Audio|Option)\b/g)) {
    elements.add(CONSTRUCTED[match[1] ?? ''] ?? '');
  }
  if (HANDED_ON.test(code)) unreadable.add(OTHER_NAME);
  // createElementNS with the page's own namespace makes any browser element, so its name is not read above.
  if (code.includes('http://www.w3.org/1999/xhtml')) unreadable.add(WORKED_OUT);
  if (PARSES_TEXT.test(code) || /\b(?:cloneNode|importNode)\b/.test(code)) {
    unreadable.add(MARKUP);
  }
  return { elements: [...elements], atoms, builtOn, unreadable: [...unreadable], roles: rolesIn(code) };
}

/** The roles code types onto an element: `setAttribute('role', ...)` and `role = ...`, both sides of a choice included. */
function rolesIn(code: string): string[] {
  const given = [...code.matchAll(/\bsetAttribute\(\s*(['"`])role\1\s*,([^;\n]*)|\.role\s*=(?!=)([^;\n]*)/g)].map(match => match[2] ?? match[3] ?? '');
  return [...new Set(given.flatMap(stringsIn).flatMap(text => text.toLowerCase().split(/\s+/)))].filter(role => role !== '');
}

/** The ways code sets a look as a piece of text, where no rule can read what it says (0128). */
const LOOK_AS_TEXT: readonly (readonly [string, RegExp])[] = [
  ['cssText', /\bcssText\b/],
  ['a style attribute', /\bsetAttribute(?:NS)?\(\s*(?:null\s*,\s*)?(['"`])style\1|\.style\s*=(?!=)/],
  ['a stylesheet of its own', /\b(?:insertRule|replaceSync|adoptedStyleSheets)\b|\bcreateElement\(\s*(['"`])style\1/],
];

export const looksAsText = keepReading((code): readonly string[] => LOOK_AS_TEXT.filter(([, pattern]) => pattern.test(code)).map(([what]) => what));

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
  dialog: ['overlay'],
  section: ['region'],
  nav: ['region'],
  main: ['region'],
  aside: ['region'],
  header: ['region'],
  footer: ['region'],
};

/**
 * Whether a card is one of the product's: it came from the released library, or the definition is the product's own, built on
 * no library, and the card is in its atoms folder. Every other coded card is a site's own.
 */
function isProduct(definition: Definition, card: Card): boolean {
  return definition.locked.includes(card.name) || (definition.manifest.library === undefined && inAtomsFolder(card.file));
}

/** The atoms in this definition that cover a browser element. */
function coveredBy(definition: Definition, tag: string): string[] {
  return (ownValue(COVERED, tag) ?? []).filter(name => ownValue(definition.entries, name)?.kind === 'coded');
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
    if (target === 'web' && !isProduct(definition, card)) checkOwnLooks(card, code, at, out);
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

/** Only atoms are coded (0053). A block and a page are compositions, so no rule reads what a coded one would draw. */
function refuseCoded(card: Card, out: Problem[]): void {
  out.push(
    error(
      'IR720',
      `"${card.name}" is a coded ${card.level}, and only atoms are coded.`,
      card.file,
      `Write "${card.name}" as a composition of atoms and blocks, with "kind": "composition" and no "targets". If it is one control of its own that no atom makes, give it "level": "atom" and name its "control".`,
    ),
  );
}

/** Elements that say nothing about what an atom is, so any number of atoms may make one: the card may name them freely. */
const NO_CONTROL: readonly string[] = ['self', 'svg', ...PLAIN_WRAPPERS];

/** The product's atoms that already make an element: the ones named for it first, then any whose card names it. */
function productMakers(definition: Definition, tag: string): string[] {
  const named = Object.values(definition.entries)
    .filter(other => other.kind === 'coded' && other.level === 'atom' && other.control === tag)
    .map(other => other.name);
  return [...new Set([...coveredBy(definition, tag), ...named])].filter(name => {
    const other = ownValue(definition.entries, name);
    return other !== undefined && other.kind !== 'composition' && isProduct(definition, other);
  });
}

/**
 * A site's own atom may not be a second copy of one of the product's (0128). "The same control" is the element alone: a role
 * is set while the page runs, so it cannot make a second button a different thing. The product's own atoms may share one,
 * as button and toggle-button do.
 */
function checkSecondControl(definition: Definition, card: Card, out: Problem[]): void {
  const tag: unknown = card.control;
  if (typeof tag !== 'string' || NO_CONTROL.includes(tag) || isProduct(definition, card)) return;
  const makers = productMakers(definition, tag);
  if (makers.length === 0) return;
  out.push(
    error(
      'IR719',
      `"${card.name}" is a site's own atom for a <${tag}>, which ${quoteList(makers.slice(0, 3))} already ${makers.length === 1 ? 'is' : 'are'}.`,
      `${card.file}.control`,
      `Compose ${makers.slice(0, 3).map(name => describe(definition, name)).join(', or ')} instead: register a composition that holds it and what "${card.name}" adds. A site codes only an atom the product does not have.`,
    ),
  );
}

/** An atom's code: the file its card names, then every file that one imports from the card's own folder. */
function atomCode(definition: Definition, card: Card): readonly string[] {
  const main = ownValue(definition.sources, card.name)?.['web'];
  return main === undefined ? [] : [main, ...(ownValue(definition.codeBeside, card.name) ?? [])].map(withoutComments);
}

/** What an atom's code writes as text, where the rules above cannot read what it draws or how it looks (0128). */
function checkAtomText(definition: Definition, card: Card, out: Problem[]): void {
  const files = atomCode(definition, card);
  const at = `${card.file}: targets.web`;
  for (const what of new Set(files.flatMap(code => madeBy(code).unreadable))) {
    // The product's atoms choose an element by a setting, such as a heading's rank; their own tests hold what that makes.
    if (what === WORKED_OUT && isProduct(definition, card)) continue;
    out.push(error('IR707', `The web code for atom "${card.name}" makes ${what}, so the check cannot tell what it draws.`, at, 'Make each element with document.createElement and a name typed in full, and set words with textContent.'));
  }
  const looks = [...new Set(files.flatMap(looksAsText))];
  if (looks.length > 0) {
    out.push(error('IR718', `The web code for atom "${card.name}" writes looks as text, with ${looks.join(' and ')}, so the check cannot tell how it looks.`, at, 'Use the ir: utility classes, which read brand settings. For a value worked out while the page runs, set one property, such as element.style.setProperty("--share", share).'));
  }
}

/**
 * An atom draws native elements, since atoms are what the rest is made from. It may make an element it covers itself
 * (a heading makes <h2>) and the control its card names. It may not invent a control that another block already is:
 * a card that must do so says which element and why in `alsoMakes`, as the left-out list does elsewhere.
 */
/** Elements a person operates. A company's atom may not leave one out of the shared list's reach: see 0064. */
const CONTROLS: readonly string[] = ['button', 'a', 'input', 'select', 'textarea', 'summary', 'details', 'dialog'];

/**
 * The one control an atom may still draw itself (0068): the links inside a document that arrives as one value, which the
 * product's rich text draws in the order they came. They are words of the document, not a control the atom keeps.
 */
const DOCUMENT_LINKS: readonly string[] = ['rich-text'];

/**
 * The other (0186): a disclosure with a `rank` draws a button in a heading in place of its `<summary>`, and a pressable
 * heading (0210) holds one. It is still the one control the atom keeps, in the only shape a screen reader finds by its headings.
 */
const HEADED_PRESS: readonly string[] = ['disclosure', 'heading'];

/**
 * Elements that hold the parts of something, such as the rows of a chart's own table of figures. A site's atom may list
 * these. Every other element an atom covers is a whole atom by itself, such as a heading or a picture (0137).
 */
const PARTS: readonly string[] = [
  ...['p', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'code', 'pre', 'figure', 'figcaption', 'option', 'label', 'legend'],
  ...['table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td'],
];

/** The roles that make a plain element one of the product's atoms, and that atom. */
const ROLE_ATOMS: Readonly<Record<string, string>> = {
  button: 'button',
  link: 'link',
  heading: 'heading',
  checkbox: 'checkbox',
  radio: 'radio',
  switch: 'switch',
  textbox: 'text-field',
  dialog: 'overlay',
  alertdialog: 'overlay',
};

/** Whether a site's own atom may give a reason for an element in `alsoMakes`: a part, a plain wrapper or a drawing. */
const mayList = (tag: string): boolean => PARTS.includes(tag) || NO_CONTROL.includes(tag);

/**
 * IR723: what a site's own atom draws is one new thing (0137). It may give a reason for the parts one of the product's
 * atoms is made of, as a chart does for its own list of figures. It may not draw a whole atom, such as a heading or a
 * picture, nor parts of two atoms: those are a block, and a block is a composition. A reason does not change that.
 */
function checkOneThing(definition: Definition, card: Card, elements: readonly string[], roles: readonly string[], out: Problem[]): void {
  if (isProduct(definition, card)) return;
  const at = `${card.file}.alsoMakes`;
  const parts = new Map<string, string>();
  for (const tag of Object.keys(card.alsoMakes ?? {})) {
    if (!elements.includes(tag) || CONTROLS.includes(tag) || NO_CONTROL.includes(tag)) continue;
    const [name] = coveredBy(definition, tag);
    if (name === undefined || name === card.name) continue;
    if (mayList(tag)) {
      if (!parts.has(name)) parts.set(name, tag);
      continue;
    }
    out.push(
      error(
        'IR723',
        `"${card.name}" lists <${tag}> in "alsoMakes", but a <${tag}> is what "${name}" already is, and a reason does not make it part of another atom.`,
        at,
        `Take the <${tag}> out of the code, and register a composition that places "${name}" and "${card.name}".`,
      ),
    );
  }
  if (parts.size > 1) {
    const names = [...parts.keys()];
    out.push(
      error(
        'IR723',
        `"${card.name}" draws parts of ${quoteList(names)} (${[...parts.values()].map(tag => `<${tag}>`).join(', ')}), so it is a block written in code. Only atoms are coded.`,
        at,
        `Register a composition that places ${quoteList(names)}, and keep in "${card.name}" only what no atom draws.`,
      ),
    );
  }
  for (const role of roles) {
    const name = ownValue(ROLE_ATOMS, role);
    if (name === undefined || ownValue(definition.entries, name)?.kind !== 'coded') continue;
    out.push(
      error(
        'IR723',
        `The web code for atom "${card.name}" gives an element the role "${role}", which makes it what "${name}" already is.`,
        `${card.file}: targets.web`,
        `Take the role out of the code, and register a composition that places "${name}" and "${card.name}".`,
      ),
    );
  }
}

function checkAtomElements(definition: Definition, card: Card, out: Problem[]): void {
  const files = atomCode(definition, card);
  if (files.length === 0) return;
  const at = `${card.file}: targets.web`;
  const made = { elements: [...new Set(files.flatMap(code => madeBy(code).elements))] };
  checkOneThing(definition, card, made.elements, [...new Set(files.flatMap(code => madeBy(code).roles))], out);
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
          : !isProduct(definition, card) && !mayList(tag)
            ? `Make it from that block instead: a composition that holds this atom and that block. A site's atom draws no whole atom of the product's (0137).`
            : `Make it from that block instead. If this atom must draw a <${tag}> itself, add "alsoMakes": { "${tag}": "why" } to its card, with the reason.`,
      ),
    );
  }
  for (const [tag, why] of Object.entries(card.alsoMakes ?? {})) {
    if (typeof why !== 'string' || why.trim() === '') {
      out.push(error('IR706', `"${card.name}" lists <${tag}> in "alsoMakes" without a reason.`, `${card.file}.alsoMakes`, 'Say in one sentence why this atom must draw the element itself.'));
    } else if (CONTROLS.includes(tag) && !(((tag === 'a' && DOCUMENT_LINKS.includes(card.name)) || (tag === 'button' && HEADED_PRESS.includes(card.name))) && isProduct(definition, card))) {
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

/**
 * An atom makes no element of the shared list in its code, not another atom and not another of itself (0128). An atom draws one
 * control; what joins atoms is a composition, which the registry, `find` and a page can read. Reading one is not making it.
 */
function checkMakesNoAtom(definition: Definition, card: Card, out: Problem[]): void {
  const files = atomCode(definition, card);
  if (files.length === 0) return;
  const names = Object.values(definition.entries).filter(other => other.kind === 'coded').map(other => other.name);
  const read = files.map(code => madeBy(code, names));
  for (const tag of new Set(read.flatMap(one => one.builtOn))) {
    const other = tag.slice('ir-'.length);
    out.push(
      error(
        'IR722',
        `The web code for atom "${card.name}" is built on the class of "${other}", so it draws "${other}" too. An atom is built on IrBlock.`,
        `${card.file}: targets.web`,
        `Extend IrBlock. To add to "${other}", register a composition that holds "${other}" and what "${card.name}" adds.`,
      ),
    );
  }
  const atoms = new Map(read.flatMap(one => one.atoms).map(one => [one.tag, one] as const));
  for (const { tag, how } of atoms.values()) {
    const name = tag.slice('ir-'.length);
    const other = ownValue(definition.entries, name);
    const is = other === undefined ? 'an element of the product' : other.name === card.name ? `"${name}" itself` : `the ${other.level} "${name}"`;
    const fix =
      other?.name === card.name
        ? `Write a composition that places "${name}" once for each one needed, with "each" for a list, and take the <${tag}> out of the code of "${name}".`
        : `Write a composition that places both "${card.name}" and ${other === undefined ? `what <${tag}> stands for` : `"${name}"`}, and take the <${tag}> out of the code of "${card.name}".`;
    out.push(error('IR721', `The web code for atom "${card.name}" makes <${tag}> ${how}, which is ${is}. An atom makes no other atom.`, `${card.file}: targets.web`, fix));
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
