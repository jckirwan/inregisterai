import { givesTypedWords, PLURAL_CASES, isBind, isPage, isWordRef, validate, ownValue, MISSING_WORD } from '@inregister/definition';
import type { CompositionNode, Definition, PageCard, PluralForms, WordRef, Words } from '@inregister/definition';
import { error, quoteList, warning, IMAGE_LINK_FIX, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards, bindShape, walkCard } from './walk.ts';
import { formPickerOf, wordsFormattersNeed, wordsPickedByPlace } from './formatters.ts';
import type { Card, Visit } from './walk.ts';
import { closestIn } from './lookup.ts';
import { constraintWords, ruleWordsInUse } from './constraints.ts';

/**
 * Text and words. The rule: no block and no structure holds literal words.
 *
 * IR201 a text value is typed in, not taken from words or content
 * IR202 a node gives text for a slot the block does not have
 * IR203 a text slot the block needs is not filled
 * IR204 a shared word does not exist in the default language
 * IR205 a word picked from data (`select`) is missing for some of the values the data can have
 * IR206 `values` does not fill exactly the blanks the word has
 * IR208 a formatter needs a word the default language does not have: the missing word, or an ordinal formatter's word (0067)
 * IR209 a word with forms is filled with more than one number, and no blank named `count` says which picks the form
 * IR207 text is bound to something that is not text (a list, a group, or yes/no)
 * IR210 a language is missing a word the default language has
 * IR211 a language has a word the default language does not have
 * IR212 a word with number forms is missing a form its language needs
 * IR213 a translation has a blank the default language does not have
 * IR216 a page ties an event to an action, and leaves out the words the control that raises it needs
 * IR214 a word in the default language nothing uses: no page, composite or image, and not app-words.json (a warning)
 * IR217 app-words.json lists a key or family that no word has (a warning)
 * IR218 a word, or one of its number forms, is only spaces (any kind, non-breaking and zero-width too) or nothing (#294)
 * IR220 a page's content is missing for a language
 * IR221 a page's content does not fit the shape the page expects
 * IR230 a field's `mask` has no place to type (`#`, `A` or `*`), or has a letter or a mark that is not punctuation, which would put
 *       words on the page from a use (0171)
 * IR228 `regions` is not a list of region codes, each given once (0164)
 * IR229 `defaultRegion` is not one of `regions` (0164)
 * IR235 a fuller spoken name (`spokenlabel`) does not hold the words the control shows (WCAG 2.5.3)
 */
export function checkText(definition: Definition): Problem[] {
  const out = problemList();
  for (const card of allCards(definition)) {
    walkCard(definition, card, visit => checkNodeText(visit, out));
    if (isPage(card)) checkContent(definition, card, out);
  }
  checkLanguages(definition, out);
  checkRegions(definition, out);
  checkFormatterWords(definition, out);
  checkUnusedWords(definition, out);
  return out;
}

/** A place to type, or a mark that stands as it is: a digit of a fixed prefix, a space or punctuation. */
const MASK = /^(?:[#A*0-9]|[\p{P}\p{Zs}+])*$/u;

/** IR230: a mask is a shape, never words. */
function checkMask(card: Card, node: CompositionNode, where: string, out: Problem[]): void {
  const mask: unknown = node.use === 'text-field' ? node.props?.['mask'] : undefined;
  if (typeof mask !== 'string' || (MASK.test(mask) && /[#A*]/.test(mask))) return;
  out.push(
    error(
      'IR230',
      `"${card.name}" gives a text-field the mask "${mask}", which ${/[#A*]/.test(mask) ? 'has a letter or a symbol of its own' : 'has no place to type'}.`,
      `${where}.props.mask`,
      'Write # for a digit, A for a letter and * for either. Between them use only spaces, punctuation and digits of a fixed prefix, such as "+1 (###) ###-####". Words belong in the label or a hint.',
    ),
  );
}

/** Codes people write that no region has, with the one they mean. */
const MEANT: Readonly<Record<string, string>> = { UK: 'GB' };

/**
 * Whether a code is a region the platform can write for. Its shape comes first, since the platform throws on some others. "ZZ" is
 * the code for a region nobody knows, so it is not one.
 */
function isRegion(code: unknown): code is string {
  if (typeof code !== 'string' || !/^([A-Z]{2}|[0-9]{3})$/.test(code) || code === 'ZZ' || Object.hasOwn(MEANT, code)) return false;
  return new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' }).of(code) !== undefined;
}

/** The regions in `inregister.json` are regions, each once, and the default one is among them (0164). */
function checkRegions(definition: Definition, out: Problem[]): void {
  const { regions, defaultRegion }: { readonly regions?: unknown; readonly defaultRegion?: unknown } = definition.manifest;
  const where = 'inregister.json: regions';
  if (regions !== undefined && !Array.isArray(regions)) {
    out.push(error('IR228', '"regions" is not a list of region codes.', where, 'Write a list, such as "regions": ["NZ", "AU"].'));
    return;
  }
  const listed: readonly unknown[] = regions ?? [];
  listed.forEach((code, index) => {
    if (!isRegion(code)) {
      const meant = typeof code === 'string' ? (ownValue(MEANT, code) ?? (isRegion(code.toUpperCase()) ? code.toUpperCase() : undefined)) : undefined;
      out.push(error('IR228', `${JSON.stringify(code)} is not a region, so dates, money and numbers cannot be written for it.`, where, meant === undefined ? 'Use two capital letters, such as "NZ", or the three digits of a wider area, such as "419" for Latin America.' : `Write "${meant}".`));
    } else if (listed.indexOf(code) !== index) out.push(error('IR228', `The region "${code}" is listed twice.`, where, 'List it once.'));
  });
  if (defaultRegion === undefined || listed.includes(defaultRegion)) return;
  out.push(error('IR229', `The default region ${JSON.stringify(defaultRegion)} is not one of "regions".`, 'inregister.json: defaultRegion', listed.length === 0 ? `Add "regions": [${JSON.stringify(defaultRegion)}], or leave "defaultRegion" out.` : `Add it to "regions", or use one of ${listed.map(code => String(code)).join(', ')}.`));
}

/** The words formatters need are in the default language, and an ordinal formatter's word has forms (0067). Other languages follow by IR210. */
function checkFormatterWords(definition: Definition, out: Problem[]): void {
  const language = definition.manifest.defaultLanguage;
  const words = ownValue(definition.words, language) ?? {};
  const file = `words/${language}.json`;
  const { plain, ordinal, needed } = wordsFormattersNeed(definition);
  for (const key of plain) {
    if (!needed.has(key) || typeof ownValue(words, key) === 'string') continue;
    out.push(error('IR208', `A value on a page is shown by a formatter, but "${language}" has no word "${key}" to show when the value is missing.`, `${file}: ${key}`, `Add "${key}" to ${file}: the one word every formatter shows for a missing value, such as "Not known". Never a symbol typed into a block.`));
  }
  for (const [key, formatter] of ordinal) {
    if (!needed.has(key) || (ownValue(words, key) !== undefined && typeof ownValue(words, key) !== 'string')) continue;
    out.push(error('IR208', `The ordinal formatter "${formatter}" places its number with the word "${key}", which "${language}" does not have as a word with forms.`, `${file}: ${key}`, `Add "${key}" to ${file} with one form for each ordinal rule of "${language}" and the number at {count}, such as { "one": "{count}st", "two": "{count}nd", "few": "{count}rd", "other": "{count}th" }.`));
  }
}

function checkNodeText(visit: Visit, out: Problem[]): void {
  const { definition, card, node, where } = visit;
  const used = node.use === undefined ? undefined : ownValue(definition.entries, node.use);
  if (used === undefined || node.outlet !== undefined) return;
  checkMask(card, node, where, out);
  const slots = used.text ?? {};
  const given: Readonly<Record<string, unknown>> = node.text ?? {};
  for (const [slot, value] of Object.entries(given)) {
    const at = `${where}.text.${slot}`;
    if (ownValue(slots, slot) === undefined) {
      const names = Object.keys(slots);
      const linkWord = used.name === 'image' && slot === 'newwindowlabel';
      const fix = linkWord ? IMAGE_LINK_FIX : names.length > 0 ? `"${used.name}" has ${quoteList(names)}.` : `"${used.name}" shows no text. Remove this.`;
      out.push(error('IR202', `"${card.name}" gives "${used.name}" text for "${slot}", which it does not have.`, at, fix));
    }
    checkTextValue(visit, value, at, out, ownValue(slots, slot)?.blanks);
  }
  // A read of words on a behaviour takes a shared word, as a text slot does (#227): it must exist in every language.
  for (const [index, use] of (node.behaviours ?? []).entries()) {
    for (const [name, value] of Object.entries(use.with ?? {})) if (isWordRef(value)) checkWordRef(visit, value, `${where}.behaviours[${index}].with.${name}`, out);
  }
  checkSpokenName(visit, given, `${where}.text.spokenlabel`, out);
  for (const [slot, rule] of Object.entries(slots)) {
    if (!rule.required || Object.hasOwn(given, slot)) continue;
    out.push(
      error('IR203', `"${card.name}" uses "${used.name}" without its "${slot}" text, which it needs.`, where, `Fill "${slot}" from a shared word or from content.`),
    );
  }
  for (const [slot, rule] of Object.entries(slots)) {
    const event = rule.requiredFor;
    if (event === undefined || rule.required || Object.hasOwn(given, slot) || ownValue(node.on, event) === undefined) continue;
    out.push(
      error(
        'IR216',
        `"${card.name}" ties "${event}" on "${used.name}" to an action, but gives no "${slot}" text. Without it the control that raises "${event}" is not drawn, so nobody can use it.`,
        where,
        `Fill "${slot}" from a shared word or from content, or take away the "${event}" action.`,
      ),
    );
  }
}

/**
 * IR235: what is heard holds what is seen (WCAG 2.5.3). Held where both are shared words, in every language; a value from data
 * is held by the block, which then says the words shown.
 */
function checkSpokenName(visit: Visit, given: Readonly<Record<string, unknown>>, at: string, out: Problem[]): void {
  const { spokenlabel, label } = given;
  if (!isWordRef(spokenlabel) || !isWordRef(label) || spokenlabel.select !== undefined || label.select !== undefined) return;
  const plain = (words: string): string => words.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
  for (const [language, words] of Object.entries(visit.definition.words)) {
    const [spoken, shown] = [ownValue(words, spokenlabel.$word), ownValue(words, label.$word)];
    if (typeof spoken !== 'string' || typeof shown !== 'string' || plain(spoken).includes(plain(shown))) continue;
    out.push(error('IR235', `"${visit.card.name}" is heard as "${spoken}" and shows "${shown}" in "${language}". A person who speaks to their computer says what they see.`, at, `Put "${shown}" in words/${language}.json "${spokenlabel.$word}", such as at its start.`));
  }
}

function checkTextValue(visit: Visit, value: unknown, at: string, out: Problem[], own?: readonly string[]): void {
  if (isWordRef(value)) {
    checkWordRef(visit, value, at, out, own);
    return;
  }
  if (isBind(value)) {
    const shape = bindShape(visit.scope, value, at, out);
    if (shape?.type === 'object' || shape?.type === 'array' || shape?.type === 'boolean') {
      out.push(error('IR207', `"${visit.card.name}" uses "${value.$bind}" as text, but it is not text.`, at, 'Bind text to a piece of text or a number.'));
    }
    // A site's own helper (0084) may pick a name for a setting. Shown as text, that name is words no language can change.
    const typing = helpersIn(value).find(name => givesTypedWords(name, visit.definition.helpers));
    if (typing !== undefined) out.push(error('IR201', `"${visit.card.name}" shows what the helper "${typing}" gives, which has words typed in its card. Words must come from the shared words or from content.`, at, `Pick a shared word by it: { "$word": "stock", "select": ${JSON.stringify(value)} }, with one word for each name it gives.`));
    return;
  }
  const shown = typeof value === 'string' ? `"${value}"` : JSON.stringify(value);
  out.push(
    error(
      'IR201',
      `"${visit.card.name}" has the words ${shown} typed straight in. Words must come from the shared words or from content.`,
      at,
      'Add the words to words/<language>.json and use { "$word": "key" }, or take them from content with { "$bind": "content.name" }.',
    ),
  );
}

/** The helpers a value goes through on its way, its args included. */
function helpersIn(value: unknown): string[] {
  if (typeof value !== 'object' || value === null) return [];
  return [...(isBind(value) && value.via !== undefined ? [value.via] : []), ...Object.values(value).flatMap(helpersIn)];
}

function blanksIn(word: string | PluralForms | undefined): string[] {
  if (word === undefined) return [];
  const texts = typeof word === 'string' ? [word] : Object.values(word);
  return [...new Set(texts.flatMap(text => [...String(text).matchAll(/\{(\w+)\}/g)].map(match => match[1] ?? '')))];
}

/** The word keys a reference can read. With `select`, one per value the data can have. */
function keysFor(visit: Visit, ref: WordRef, at: string, out: Problem[]): string[] | undefined {
  if (ref.select === undefined) return [ref.$word];
  if (!isBind(ref.select)) {
    out.push(error('IR205', `"${visit.card.name}" picks a word from the "${ref.$word}" family, but "select" does not point at a value.`, at, 'Set "select" to { "$bind": "path" }.'));
    return undefined;
  }
  const shape = bindShape(visit.scope, ref.select, `${at}.select`, out);
  if (shape === undefined) return undefined;
  if (shape.enum === undefined) {
    out.push(
      error(
        'IR205',
        `"${visit.card.name}" picks a word from the "${ref.$word}" family using "${ref.select.$bind}", which can be anything. There is no way to know every word exists.`,
        at,
        'Pick from a value that has a fixed set of choices.',
      ),
    );
    return undefined;
  }
  return shape.enum.map(value => `${ref.$word}.${String(value)}`);
}

/** `own` are the blanks the block fills itself: the word may hold them, and the page does not. */
function checkWordRef(visit: Visit, ref: WordRef, at: string, out: Problem[], own: readonly string[] = []): void {
  const { definition, card } = visit;
  const language = definition.manifest.defaultLanguage;
  const words = ownValue(definition.words, language) ?? {};
  const keys = keysFor(visit, ref, at, out);
  if (keys === undefined) return;
  const missing = keys.filter(key => ownValue(words, key) === undefined);
  if (missing.length > 0 && ref.select !== undefined) {
    out.push(error('IR205', `"${card.name}" picks a word from the "${ref.$word}" family, but ${quoteList(missing)} ${missing.length === 1 ? 'does' : 'do'} not exist.`, at, `Add ${quoteList(missing)} to every words file.`));
  } else if (missing.length > 0) {
    const close = closestIn(definition, ref.$word, words);
    const fix = close.length > 0 ? `Use a word that exists. The closest are ${quoteList(close)}. Or add "${ref.$word}" to every words file.` : `Add "${ref.$word}" to every words file.`;
    out.push(error('IR204', `"${card.name}" uses a shared word called "${ref.$word}", which does not exist.`, at, fix));
  }
  checkValues(visit, ref, keys.flatMap(key => blanksIn(ownValue(words, key))).filter(name => !own.includes(name) || Object.hasOwn(ref.values ?? {}, name)), missing.length === keys.length, at, out);
  checkFormPicker(ref, keys.filter(key => ownValue(words, key) !== undefined && typeof ownValue(words, key) !== 'string'), at, out);
}

/**
 * A word with forms takes its form from one number. Filled with several blanks, as in "{rank} highest of {count}", the one named
 * `count` says which, so a place and a total are never mixed up (IR209).
 */
function checkFormPicker(ref: WordRef, withForms: readonly string[], at: string, out: Problem[]): void {
  const names = Object.keys(ref.values ?? {});
  if (withForms.length === 0 || names.length < 2 || formPickerOf(ref.values ?? {}) !== undefined) return;
  out.push(
    error(
      'IR209',
      `The word "${ref.$word}" changes with a number and is filled with ${quoteList(names.map(name => `{${name}}`))}, so nothing says which of them picks its form.`,
      at,
      `Name the blank whose number picks the form "count", in the word and in "values", such as "{rank} highest of {count}". A place shown by an ordinal formatter as "count" picks by the language's ordinal rules.`,
    ),
  );
}

function checkValues(visit: Visit, ref: WordRef, blanks: readonly string[], wordUnknown: boolean, at: string, out: Problem[]): void {
  const values: Readonly<Record<string, unknown>> = ref.values ?? {};
  for (const [name, value] of Object.entries(values)) {
    if (isBind(value)) bindShape(visit.scope, value, `${at}.values.${name}`, out);
    else out.push(error('IR206', `The blank "${name}" in "${ref.$word}" is filled with something typed in.`, `${at}.values.${name}`, 'Fill a blank with { "$bind": "path" }.'));
  }
  if (wordUnknown) return;
  const needed = [...new Set(blanks)];
  const unfilled = needed.filter(name => !Object.hasOwn(values, name));
  const extra = Object.keys(values).filter(name => !needed.includes(name));
  if (unfilled.length > 0) {
    out.push(error('IR206', `The word "${ref.$word}" has ${blankList(unfilled)} that "${visit.card.name}" does not fill.`, at, `Add ${quoteList(unfilled)} to "values".`));
  }
  if (extra.length > 0) {
    out.push(error('IR206', `"${visit.card.name}" fills ${blankList(extra)} that the word "${ref.$word}" does not have.`, at, `Remove ${quoteList(extra)} from "values", or add the blank to the word.`));
  }
}

function blankList(names: readonly string[]): string {
  return `${names.length === 1 ? 'a blank' : 'blanks'} ${names.map(name => `{${name}}`).join(', ')}`;
}

function checkContent(definition: Definition, page: PageCard, out: Problem[]): void {
  if (page.content === undefined) return;
  const { key, shape } = page.content;
  // Content handed in while the app runs has no files here. The target checks it against the shape when the page is drawn.
  if (page.content.handedIn === true) return;
  for (const language of definition.manifest.languages) {
    const file = `content/${key}.${language}.json`;
    const value = ownValue(ownValue(definition.content, key), language);
    if (value === undefined) {
      out.push(error('IR220', `"${page.name}" has no content in "${language}".`, file, `Add ${file} with the same fields as the other languages.`));
      continue;
    }
    const issues = validate(value, shape);
    if (issues.length > 0) {
      out.push(error('IR221', `The "${language}" content for "${page.name}" does not fit what the page expects: ${issues.join('; ')}.`, file, 'Make the content match the shape on the page card.'));
    }
  }
}

function neededForms(language: string, type: Intl.PluralRuleType = 'cardinal'): string[] {
  const categories: readonly string[] = new Intl.PluralRules(language, { type }).resolvedOptions().pluralCategories;
  return PLURAL_CASES.filter(form => categories.includes(form));
}

/** A word with forms needs one for each number rule of its language. An ordinal formatter's word follows the ordinal rules: 1st, 2nd, 3rd (0067). */
function checkForms(language: string, words: Words, ordinal: ReadonlySet<string>, out: Problem[]): void {
  for (const [key, word] of Object.entries(words)) {
    if (typeof word === 'string') continue;
    const isOrdinal = ordinal.has(key);
    const needed = neededForms(language, isOrdinal ? 'ordinal' : 'cardinal');
    const forms: Readonly<Record<string, string | undefined>> = word;
    const missing = needed.filter(form => ownValue(forms, form) === undefined);
    if (missing.length === 0) continue;
    out.push(
      error(
        'IR212',
        `The word "${key}" changes with ${isOrdinal ? 'a place in an order' : 'a number'}, and in "${language}" it is missing the ${missing.length === 1 ? 'form' : 'forms'} ${quoteList(missing)}.`,
        `words/${language}.json: ${key}`,
        `"${language}" needs ${quoteList(needed)}. Add the missing ones.`,
      ),
    );
  }
}

/**
 * The product's words no language has to add (0139): filled from the base in the default language, written by the site in no
 * language, and used by nothing. A language the base does not ship is asked for every other word.
 */
function unaskedBaseWords(definition: Definition): Set<string> {
  const unasked = new Set(ownValue(definition.filledWords, definition.manifest.defaultLanguage) ?? []);
  if (unasked.size === 0) return unasked;
  for (const language of definition.manifest.languages) {
    const filled = new Set(ownValue(definition.filledWords, language) ?? []);
    for (const key of Object.keys(ownValue(definition.words, language) ?? {})) if (!filled.has(key)) unasked.delete(key);
  }
  const used = new Set<string>([...wordsFormattersNeed(definition).needed, ...ruleWordsInUse(definition), ...(definition.appWords ?? [])]);
  const families = new Set<string>((definition.appWords ?? []).flatMap(listed => (listed.endsWith('.*') ? [listed.slice(0, -2)] : [])));
  for (const card of allCards(definition)) wordsAsked(card, used, families);
  for (const image of Object.values(definition.images ?? {})) if (typeof image.alt === 'string') used.add(image.alt);
  for (const key of unasked) if (used.has(key) || [...families].some(family => key.startsWith(`${family}.`))) unasked.delete(key);
  return unasked;
}

function checkAgainstDefault(definition: Definition, language: string, unasked: ReadonlySet<string>, out: Problem[]): void {
  const base = definition.manifest.defaultLanguage;
  const baseWords = ownValue(definition.words, base) ?? {};
  const words = ownValue(definition.words, language) ?? {};
  const file = `words/${language}.json`;
  for (const [key, baseWord] of Object.entries(baseWords)) {
    const word = ownValue(words, key);
    if (word === undefined) {
      if (unasked.has(key)) continue;
      out.push(error('IR210', `The word "${key}" exists in "${base}" but not in "${language}".`, `${file}: ${key}`, `Add "${key}" to ${file}.`));
      continue;
    }
    if (typeof word !== typeof baseWord) {
      const kind = typeof baseWord === 'string' ? 'a plain word' : 'a word that changes with a number';
      out.push(error('IR212', `The word "${key}" is ${kind} in "${base}", but not in "${language}".`, `${file}: ${key}`, `Write "${key}" the same way in both languages.`));
      continue;
    }
    const known = blanksIn(baseWord);
    const unknown = blanksIn(word).filter(name => !known.includes(name));
    if (unknown.length > 0) {
      out.push(error('IR213', `The word "${key}" in "${language}" has ${blankList(unknown)} that the "${base}" word does not have. Nothing will fill it.`, `${file}: ${key}`, `Use only the blanks the "${base}" word has.`));
    }
  }
  for (const key of Object.keys(words)) {
    if (ownValue(baseWords, key) !== undefined) continue;
    out.push(error('IR211', `The word "${key}" exists in "${language}" but not in "${base}".`, `${file}: ${key}`, `Add "${key}" to words/${base}.json, or remove it from ${file}.`));
  }
}

function checkLanguages(definition: Definition, out: Problem[]): void {
  const ordinal = new Set([...wordsFormattersNeed(definition).ordinal.keys(), ...wordsPickedByPlace(definition)]);
  const unasked = unaskedBaseWords(definition);
  for (const language of definition.manifest.languages) {
    if (language !== definition.manifest.defaultLanguage) checkAgainstDefault(definition, language, unasked, out);
    checkForms(language, ownValue(definition.words, language) ?? {}, ordinal, out);
    checkBlank(language, ownValue(definition.words, language) ?? {}, out);
  }
}

/** Nothing but space of any kind: plain, non-breaking, thin, ideographic, and the zero-width ones a plain trim leaves. */
const ONLY_SPACE = /^[\s\u200b-\u200d\u2060\ufeff]*$/u;

/** IR218: a word carries words. A blank one carries layout, which a translator cannot translate and a screen reader may read. */
function checkBlank(language: string, words: Words, out: Problem[]): void {
  for (const [key, word] of Object.entries(words)) {
    const values: readonly (string | undefined)[] = typeof word === 'string' ? [word] : Object.values(word as Readonly<Record<string, string | undefined>>);
    if (!values.some(value => typeof value === 'string' && ONLY_SPACE.test(value))) continue;
    out.push(
      error(
        'IR218',
        `The word "${key}" in "${language}" is only spaces, so a translator sees nothing to translate and a screen reader may read a blank.`,
        `words/${language}.json: ${key}`,
        `Take "${key}" out and leave the text empty when there is nothing to say. To keep the line's height while it is empty, give the text reserve: true. For a select that starts with nothing chosen and shows no words, give it value "" and no placeholder.`,
      ),
    );
  }
}

/** Every word key a placed block asks for. A word picked from data (`select`) counts for its whole family, `key.*`. */
function wordsAsked(value: unknown, keys: Set<string>, families: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) wordsAsked(item, keys, families);
  } else if (typeof value === 'object' && value !== null) {
    const record = value as Record<string, unknown>;
    if (typeof record['$word'] === 'string') (record['select'] === undefined ? keys : families).add(record['$word']);
    for (const inner of Object.values(record)) wordsAsked(inner, keys, families);
  }
}

/** A word nothing asks for is dead weight that every agent reads. Warn, so it is removed. A mistake only for what is wasted, not for what is wrong. */
function checkUnusedWords(definition: Definition, out: Problem[]): void {
  const language = definition.manifest.defaultLanguage;
  const keys = new Set<string>();
  const families = new Set<string>();
  for (const card of allCards(definition)) wordsAsked(card, keys, families);
  // A registered image's alt text is a word too, asked for wherever the image is drawn.
  for (const image of Object.values(definition.images ?? {})) if (typeof image.alt === 'string') keys.add(image.alt);
  // The words formatters show are asked for wherever a value is formatted (0067).
  const formatterWords = wordsFormattersNeed(definition);
  for (const key of [...formatterWords.plain, ...formatterWords.ordinal.keys()]) keys.add(key);
  // What a reader is told when a constraint is not met (0125).
  for (const key of constraintWords(definition)) keys.add(key);
  // Words the app's own code reads, listed in app-words.json: a key, or a family written `nav.*`.
  const appWords = definition.appWords ?? [];
  for (const listed of appWords) (listed.endsWith('.*') ? families : keys).add(listed.endsWith('.*') ? listed.slice(0, -2) : listed);
  const known = Object.keys(ownValue(definition.words, language) ?? {});
  // The keys that start with a family sit side by side once sorted: from "nav." up to "nav/", as "/" comes right after ".".
  const sorted = [...known].sort();
  const place = (text: string): number => {
    let low = 0;
    let high = sorted.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((sorted[middle] as string) < text) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  const starts = new Map<number, number>();
  for (const family of families) {
    const [from, to] = [place(`${family}.`), place(`${family}/`)];
    if (from === to) continue;
    starts.set(from, (starts.get(from) ?? 0) + 1);
    starts.set(to, (starts.get(to) ?? 0) - 1);
  }
  const inFamily = new Set<string>();
  let open = 0;
  sorted.forEach((key, index) => {
    open += starts.get(index) ?? 0;
    if (open > 0) inFamily.add(key);
  });
  // A word the base brought (0139) is the product's, and waits there for the site that needs it.
  const fromBase = new Set(ownValue(definition.filledWords, language) ?? []);
  for (const key of known) {
    if (fromBase.has(key)) continue;
    // The product's own word for a missing value waits for the first formatter (IR208), so it is never unused.
    if (keys.has(key) || inFamily.has(key) || key === MISSING_WORD) continue;
    out.push(
      warning(
        'IR214',
        `The word "${key}" is not used by any page, composite or image, and app-words.json does not list it.`,
        `words/${language}.json: ${key}`,
        `Remove it with register and "remove": { "words": ["${key}"] }, or use it. If the app's own code reads it, add "${key}" to app-words.json.`,
      ),
    );
  }
  // A listed key that names no word is a list gone stale, and it would hide nothing.
  for (const listed of appWords) {
    const family = listed.endsWith('.*') ? listed.slice(0, -2) : undefined;
    if (family === undefined ? Object.hasOwn(definition.words[language] ?? {}, listed) : place(`${family}.`) < place(`${family}/`)) continue;
    out.push(
      warning(
        'IR217',
        `app-words.json lists "${listed}", but no word in "${language}" ${family === undefined ? 'has that key' : 'starts with that family'}.`,
        `app-words.json: ${listed}`,
        `Take "${listed}" out of app-words.json, or add the word the app reads to words/${language}.json.`,
      ),
    );
  }
}
