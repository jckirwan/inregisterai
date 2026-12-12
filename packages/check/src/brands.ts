import { FONT_SYNTHESIS, measureContrast, referencesIn, resolveToken } from '@inregister/definition';
import type { Definition, Floor, Tokens } from '@inregister/definition';
import { error, quoteList, warning } from './problem.ts';
import type { Problem } from './problem.ts';

/**
 * Brands.
 *
 * IR501 a brand does not set something the other brands set
 * IR502 a brand sets something the other brands do not
 * IR503 a setting points at another setting that is not in the same brand or the shared file
 * IR504 a setting's value cannot be worked out (the settings point at each other in a circle)
 * IR505 a brand breaks a floor: text is not readable enough on its background
 * IR506 (warning) a floor cannot be measured, because a value is not a colour the check can read
 * IR507 a floor names a setting a brand does not have
 * IR508 a brand does not set something the blocks of the released library read
 * IR509 (warning) a floor cannot be measured, because a see-through colour has no solid colour behind it
 * IR514 a setting's name or value holds CSS punctuation or a function that would change the stylesheet around it
 * IR515 a step of a scale has a name that is not plain (letters, digits and hyphens); it is raised in scales.ts
 * IR517 `--font-synthesis` is not auto, none, or a list of weight, style, small-caps and position
 */
export function checkBrands(definition: Definition): Problem[] {
  const out: Problem[] = [];
  checkSameList(definition, out);
  checkPointers('shared', definition.sharedTokens, {}, out);
  checkText('shared', definition.sharedTokens, out);
  checkSynthesis('shared', definition.sharedTokens, out);
  for (const [id, tokens] of Object.entries(definition.brands)) {
    checkText(id, tokens, out);
    checkSynthesis(id, tokens, out);
    checkRequired(id, tokens, definition, out);
    checkPointers(id, tokens, definition.sharedTokens, out);
    for (const floor of definition.floors) checkFloor(id, tokens, definition.sharedTokens, floor, out);
  }
  return out;
}

/** A brand value may not hold what would end its declaration, open a rule, a comment or a fetch, or carry a hidden character. */
const UNSAFE_VALUE = /[;{}<\\\u0000-\u001f\u007f]|\/\*|\*\/|@import|url\(|expression\(/i;
const SETTING_NAME = /^--[A-Za-z0-9_-]+$/;

/** The only functions a brand value may call. Anything else could fetch a file or draw from one. */
export const ALLOWED_FUNCTIONS: readonly string[] = ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color', 'color-mix', 'calc', 'var', 'clamp', 'min', 'max', 'cubic-bezier', 'steps'];

/** Do the quotes in a value close? A string may not run past the end of its declaration. */
function quotesBalance(value: string): boolean {
  let open: string | undefined;
  for (const char of value) {
    if (open === undefined && (char === '"' || char === "'")) open = char;
    else if (char === open) open = undefined;
  }
  return open === undefined;
}

/** Says whether every ( and [ outside a quoted string is closed, in order, so a value cannot open a block that runs past its own declaration. */
function bracketsBalance(value: string): boolean {
  const stack: string[] = [];
  let quote: string | undefined;
  for (const char of value) {
    if (quote !== undefined) {
      if (char === quote) quote = undefined;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '(' || char === '[') stack.push(char === '(' ? ')' : ']');
    else if (char === ')' || char === ']') {
      if (stack.pop() !== char) return false;
    }
  }
  return stack.length === 0;
}

/** Says why a setting's name or value cannot be written into a stylesheet, or undefined when it is fine. */
export function unsafeBrandText(name: string, value: string): string | undefined {
  if (!SETTING_NAME.test(name)) return `the name "${name}" is not a setting name`;
  const found = UNSAFE_VALUE.exec(value);
  if (found !== null) {
    const bad = found[0];
    return `the value of "${name}" holds ${/[\u0000-\u001f\u007f]/.test(bad) ? 'a control character or a new line' : `"${bad}"`}`;
  }
  // A function call is named, and only the plain colour, length and timing functions are allowed.
  for (const call of value.matchAll(/([A-Za-z_-][\w-]*)\s*\(/g)) {
    const fn = (call[1] ?? '').toLowerCase();
    if (!ALLOWED_FUNCTIONS.includes(fn)) return `the value of "${name}" calls "${call[1] ?? ''}(", which a brand value may not (it may use ${ALLOWED_FUNCTIONS.join(', ')})`;
  }
  if (!quotesBalance(value)) return `the value of "${name}" has a quote that is never closed`;
  if (!bracketsBalance(value)) return `the value of "${name}" has a bracket that is never closed, or closed before it opens`;
  return undefined;
}

function checkText(id: string, tokens: Tokens, out: Problem[]): void {
  const file = `brands/${id}.css`;
  for (const [name, value] of Object.entries(tokens)) {
    const why = unsafeBrandText(name, value);
    if (why !== undefined) {
      out.push(error('IR514', `In brand "${id}", ${why}. A value may not hold ; { } < /* */ a backslash, a new line or @import, may call only the plain colour, length and timing functions, and must close its quotes.`, `${file}: ${name}`, `Write "${name}" as a plain value such as a colour, a length or a font stack, with none of those in it.`));
    }
  }
}

/** IR517: `--font-synthesis` takes only what the stylesheet can write as `font-synthesis`. */
function checkSynthesis(id: string, tokens: Tokens, out: Problem[]): void {
  const value = Object.hasOwn(tokens, '--font-synthesis') ? tokens['--font-synthesis'] : undefined;
  if (value === undefined || FONT_SYNTHESIS.test(value.trim())) return;
  out.push(error('IR517', `In brand "${id}", "--font-synthesis" is "${value}", which is not a font-synthesis value.`, `brands/${id}.css: --font-synthesis`, 'Write auto to leave it to the site, none to stop the browser inventing a bold or an italic, or a list of weight, style, small-caps and position.'));
}

function ownSettings(tokens: Tokens): string[] {
  return Object.keys(tokens).filter(name => !name.startsWith('--palette-'));
}

/** A setting most brands have is "missing" from the rest. A setting only a few have is "extra" in those. */
function checkSameList(definition: Definition, out: Problem[]): void {
  const brands = Object.entries(definition.brands);
  const setBy = new Map<string, string[]>();
  for (const [id, tokens] of brands) {
    for (const name of ownSettings(tokens)) setBy.set(name, [...(setBy.get(name) ?? []), id]);
  }
  for (const [id, tokens] of brands) {
    const missing = [...setBy].filter(([name, ids]) => !(name in tokens) && ids.length * 2 >= brands.length).map(([name]) => name);
    const extra = ownSettings(tokens).filter(name => (setBy.get(name)?.length ?? 0) * 2 < brands.length);
    const file = `brands/${id}.css`;
    if (missing.length > 0) {
      out.push(error('IR501', `Brand "${id}" does not set ${quoteList(missing)}, which other brands set.`, file, `Add ${quoteList(missing)} to ${file}. Every brand must set the same list.`));
    }
    if (extra.length > 0) {
      out.push(error('IR502', `Brand "${id}" sets ${quoteList(extra)}, which other brands do not.`, file, `Remove it from ${file}, or add it to every brand. A brand's own raw values must start with "--palette-".`));
    }
  }
}

/** With a released library, the list every brand must set comes from the library: it is what the locked blocks read. */
function checkRequired(id: string, tokens: Tokens, definition: Definition, out: Problem[]): void {
  const missing = definition.requiredSettings.filter(name => !(name in tokens) && !(name in definition.sharedTokens));
  if (missing.length === 0) return;
  const file = `brands/${id}.css`;
  const from = definition.library === undefined ? 'the library' : `${definition.library.name} ${definition.library.version}`;
  out.push(error('IR508', `Brand "${id}" does not set ${quoteList(missing)}. The blocks of ${from} read ${missing.length === 1 ? 'it' : 'them'}.`, file, `Add ${quoteList(missing)} to ${file}.`));
}

function checkPointers(id: string, tokens: Tokens, shared: Tokens, out: Problem[]): void {
  const file = `brands/${id}.css`;
  for (const [name, value] of Object.entries(tokens)) {
    const unknown = referencesIn(value).filter(target => !(target in tokens) && !(target in shared));
    if (unknown.length > 0) {
      const place = id === 'shared' ? 'the shared file' : `brand "${id}" or the shared file`;
      out.push(error('IR503', `"${name}" points at ${quoteList(unknown)}, which is not set in ${place}.`, `${file}: ${name}`, `Point at a setting in ${place}, or add the missing one.`));
      continue;
    }
    if (resolveToken(name, tokens, shared) === undefined) {
      out.push(error('IR504', `The value of "${name}" cannot be worked out. Its settings point at each other in a circle, or at something missing.`, `${file}: ${name}`, 'Give one of the settings in the chain a plain value.'));
    }
  }
}

function checkFloor(id: string, tokens: Tokens, shared: Tokens, floor: Floor, out: Problem[]): void {
  const where = `brands/${id}.css: ${floor.text} on ${floor.on}`;
  const text = resolveToken(floor.text, tokens, shared);
  const surface = resolveToken(floor.on, tokens, shared);
  if (text === undefined || surface === undefined) {
    const missing = [floor.text, floor.on].filter((_name, index) => [text, surface][index] === undefined);
    out.push(error('IR507', `Brand "${id}" has no usable value for ${quoteList(missing)}, so a readability limit cannot be checked. ${floor.why}`, where, `Set ${quoteList(missing)} in brands/${id}.css.`));
    return;
  }
  const page = floor.on === '--color-surface' ? undefined : resolveToken('--color-surface', tokens, shared);
  const result = measureContrast(text, surface, page);
  if (result.kind === 'not-a-colour') {
    out.push(warning('IR506', `In brand "${id}", the readability of "${floor.text}" on "${floor.on}" cannot be measured, because ${quoteList(result.values)} ${result.values.length === 1 ? 'is' : 'are'} not ${result.values.length === 1 ? 'a colour' : 'colours'} the check can read.`, where, 'Write these as hex, rgb(), hsl(), oklch(), oklab() or a colour name, with no var() left in them, or check the pair by eye.'));
    return;
  }
  if (result.kind === 'see-through') {
    const why = floor.on === '--color-surface' ? 'it is the page colour itself' : '"--color-surface" is not a solid colour either';
    out.push(warning('IR509', `In brand "${id}", "${floor.on}" (${result.values.join(', ')}) is see-through, and ${why}, so there is no solid colour behind it to measure against.`, where, `Make "${floor.on}" a solid colour with no alpha, or give "--color-surface" a solid colour in brands/${id}.css.`));
    return;
  }
  const measured = result.ratio;
  if (measured >= floor.min) return;
  out.push(
    error(
      'IR505',
      `In brand "${id}", "${floor.text}" (${text}) on "${floor.on}" (${surface}) has a contrast of ${measured.toFixed(2)}. The least allowed is ${floor.min}. ${floor.why}`,
      where,
      `Pick a darker or lighter colour for one of the two, until the contrast is at least ${floor.min}.`,
    ),
  );
}
