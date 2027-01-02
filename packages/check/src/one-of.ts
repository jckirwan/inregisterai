import { ownValue, childLists, isBind } from '@inregister/definition';
import type { BehaviourUse, CompositionNode, Definition } from '@inregister/definition';
import { error, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards } from './walk.ts';
import type { Card } from './walk.ts';

/**
 * Settings that come as one of two, and a fold that needs a container around it (0055).
 *
 * IR170 an `announce` is given both `text` and `says`, or neither: it says one thing, from words or from a part
 * IR171 `mark-current` is given both `current` and `last`, or neither: one says which item is current
 * IR172 `fold-when-narrow` folds `within` a container, but no node around it in the same card is marked `container`
 * IR173 an `icon` is given neither a `name` nor a `tone`, so nothing says which symbol it draws
 * IR225 a `badge` shows one letter and has no `spokenlabel`, so nothing says what the letter means (#368)
 * IR198 a `heading` has neither words nor a link, or a link beside its own words (0273)
 * IR223 an `outside-link` has no `label` and holds no picture with alt text, so nothing names the link (issue 268)
 * IR219 an `outside-link`'s picture slot holds something other than one `image`, a `button`'s other than one `image` or `avatar`, or a link's picture beside `show: icon-only`
 * IR222 a `button` with an `iconframe`, or an `icon-button`, is given neither an `icon` nor a `move`, so nothing says which symbol it shows
 */
export function checkOneOf(definition: Definition): Problem[] {
  const out = problemList();
  for (const card of allCards(definition)) {
    if (definition.locked.includes(card.name)) continue;
    walk(definition, card, card.composition ?? [], `${card.file}: composition`, false, out);
  }
  return out;
}

/** One letter of an alphabet that spells: alone, it is an initial and not a word. */
const ONE_LETTER = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]\p{M}*$/u;

/** The words a badge shows in one language, where the definition holds them: a shared word, or the page's own content. */
function shownIn(definition: Definition, card: Card, label: unknown, language: string): string | undefined {
  if (typeof label === 'string') return label;
  if (typeof label !== 'object' || label === null) return undefined;
  const { $word, $bind } = label as { readonly $word?: unknown; readonly $bind?: unknown };
  if (typeof $word === 'string') {
    const word = ownValue(definition.words[language], $word);
    return typeof word === 'string' ? word : undefined;
  }
  if (typeof $bind !== 'string' || !$bind.startsWith('content.') || !('content' in card)) return undefined;
  const key = (card.content as { readonly key?: string } | undefined)?.key;
  let value: unknown = key === undefined ? undefined : definition.content[key]?.[language];
  for (const part of $bind.slice('content.'.length).split('.')) value = typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[part] : undefined;
  return typeof value === 'string' ? value : undefined;
}

/** IR225: a badge of one letter is named by words of its own, or a screen reader says only the letter. */
function lettered(definition: Definition, card: Card, node: CompositionNode, where: string, out: Problem[]): void {
  if (node.text?.['spokenlabel'] !== undefined) return;
  const language = definition.manifest.languages.find(one => ONE_LETTER.test(shownIn(definition, card, node.text?.['label'], one)?.trim() ?? ''));
  if (language === undefined) return;
  const letter = shownIn(definition, card, node.text?.['label'], language)?.trim() ?? '';
  out.push(error('IR225', `A "badge" in "${card.name}" shows only "${letter}" in "${language}", so a screen reader says a letter and not what it means.`, `${where}.text.label`, 'Give it a "spokenlabel" in words, such as who or what the letter stands for, or show a word in "label".'));
}

/** A value given at all: a word, a bind or a literal. A literal `false` counts as left out. */
const given = (value: unknown): boolean => value !== undefined && value !== false && value !== '';

function walk(definition: Definition, card: Card, nodes: readonly CompositionNode[], at: string, inside: boolean, out: Problem[]): void {
  nodes.forEach((node, index) => {
    const where = `${at}[${index}]`;
    if (node.use === 'announce') announce(card, node, where, out);
    if (node.use === 'badge') lettered(definition, card, node, where, out);
    if (node.use === 'outside-link') pictureLink(definition, card, node, where, out);
    if (node.use === 'heading') headingWords(card, node, where, out);
    if (node.use === 'button') buttonPicture(card, node, where, out);
    if (node.use === 'linked-image' && typeof node.props?.['name'] === 'string' && !named(definition, node.props['name'])) {
      out.push(error('IR223', `A "linked-image" in "${card.name}" shows "${node.props['name']}", which has no alt text, so nothing names the link.`, `${where}.props.name`, `Give the image "${node.props['name']}" alt text in its asset card, or show a picture that has some. A decorative picture is never a link.`));
    }
    if (node.use === 'icon' && !given(node.props?.['name']) && (!given(node.props?.['tone']) || node.props?.['tone'] === 'none')) {
      out.push(error('IR173', `An "icon" in "${card.name}" is given neither a "name" nor a "tone", so nothing says which symbol to draw.`, where, 'Give it a "name" from the brand\'s icon set, or a "tone" (info, success, warning or danger), which draws that tone\'s own symbol.'));
    }
    const iconAlone = node.use === 'icon-button' || (node.use === 'button' && given(node.props?.['iconframe']));
    if (iconAlone && !given(node.props?.['icon']) && !given(node.props?.['move'])) {
      const what = node.use === 'button' ? 'A "button" with an "iconframe"' : 'An "icon-button"';
      out.push(error('IR222', `${what} in "${card.name}" is given neither an "icon" nor a "move", so nothing says which symbol it shows.`, where, 'Give it an "icon" from the brand\'s icon set, or "move" (up or down), which draws the product\'s own symbol for moving an item.'));
    }
    const uses: readonly BehaviourUse[] = Array.isArray(node.behaviours) ? node.behaviours : [];
    for (const use of uses) {
      if (use.use === 'mark-current') markCurrent(card, node, use, where, out);
      if (use.use === 'fold-when-narrow' && !inside && use.with?.['within'] === 'container') {
        out.push(
          error(
            'IR172',
            `"fold-when-narrow" on "${node.use ?? ''}" in "${card.name}" folds within a container, but nothing around it in "${card.name}" is marked as one.`,
            where,
            `Mark a node around it with "container": true, such as the root of "${card.name}", so the fold measures that width. Or fold within the screen.`,
          ),
        );
      }
    }
    const holds = inside || node.container !== undefined;
    for (const [name, children] of childLists(node)) walk(definition, card, children, `${where}.${name}`, holds, out);
  });
}

/** A registered picture with alt text: a link holding it is named by it. A decorative picture or a name not registered is not. */
function named(definition: Definition, name: string): boolean {
  const image = Object.hasOwn(definition.images, name) ? definition.images[name] : undefined;
  return image !== undefined && image.decorative !== true && typeof image.alt === 'string' && image.alt !== '';
}

/** Whether an image node has alt text that will name a link: a content picture (its alt is required), a bound name, or a registered picture with alt. */
function hasAlt(definition: Definition, image: CompositionNode): boolean {
  const picture = image.props?.['picture'];
  const name = image.props?.['name'];
  if (given(picture)) return true;
  if (typeof name === 'string') return named(definition, name);
  return given(name);
}

/** What a node's slots and children hold. What `otherwise` lists is drawn in the node's place, so it is in none of them. */
const inside = (node: CompositionNode): readonly CompositionNode[] => childLists(node).flatMap(([name, children]) => (name === 'otherwise' ? [] : children));

function pictureLink(definition: Definition, card: Card, node: CompositionNode, where: string, out: Problem[]): void {
  const held = inside(node);
  const image = held.length === 1 && held[0]?.use === 'image' ? held[0] : undefined;
  if (held.length > 0 && image === undefined) {
    out.push(error('IR219', `An "outside-link" in "${card.name}" holds ${held.length === 1 ? `a "${held[0]?.use ?? 'node'}"` : `${held.length} nodes`} in its picture slot, which takes one "image".`, where, held[0]?.use === 'icon' ? 'For an icon as the whole link, write "icon" and "show": "icon-only" on the outside-link, and take the picture out.' : 'Put one "image" in the outside-link, the picture that is the link. Words go in its label.'));
  }
  if (held.length > 0 && node.props?.['show'] === 'icon-only') {
    out.push(error('IR219', `An "outside-link" in "${card.name}" holds a picture and is set to show only its icon.`, `${where}.props.show`, 'Take "show" off: the picture is what is seen, so there are no words to hide.'));
  }
  // A slot that holds something else is IR219's to say; a link with nothing in it, or a picture with no alt text, is this one.
  if (!given(node.text?.['label']) && (held.length === 0 || (image !== undefined && !hasAlt(definition, image)))) {
    out.push(
      error(
        'IR223',
        image === undefined ? `An "outside-link" in "${card.name}" has no label and holds no picture, so nothing names the link.` : `An "outside-link" in "${card.name}" has no label, and the picture it holds has no alt text, so nothing names the link.`,
        where,
        image === undefined ? 'Give it a "label" that says where it goes, or put an "image" with alt text in it, which names it.' : 'Give it a "label", or show a picture that has alt text. A decorative picture never names a link.',
      ),
    );
  }
}

/** IR198: a heading says its own words, or holds the one link that is its words (0273). */
function headingWords(card: Card, node: CompositionNode, where: string, out: Problem[]): void {
  const held = inside(node);
  const own = given(node.text?.['text']);
  const link = held.length === 1 && (held[0]?.use === 'link' || held[0]?.use === 'outside-link');
  if (held.length === 0 ? own : link && !own && !given(node.props?.['pressable']) && !given(node.props?.['icon'])) return;
  const message = held.length === 0 ? `A "heading" in "${card.name}" has no "text" and holds no link, so it says nothing.` : `A "heading" in "${card.name}" takes one "link" or "outside-link" in its link slot, as its words, with no "text", "icon" or "pressable" beside it.`;
  out.push(error('IR198', message, where, 'Give the heading "text", or put one link in its link slot and leave "text", "icon" and "pressable" off: the link has its own label and icon.'));
}

function buttonPicture(card: Card, node: CompositionNode, where: string, out: Problem[]): void {
  const held = inside(node);
  // A colour chip only shows, so it may be the picture of a button, as the swatch that opens a colour picker is.
  const chip = held[0]?.use === 'colour-area' && held[0].props?.['shape'] === 'chip' && held[0].text?.['badwords'] === undefined;
  if (held.length === 0 || (held.length === 1 && (held[0]?.use === 'image' || held[0]?.use === 'avatar' || chip))) return;
  out.push(error('IR219', `A "button" in "${card.name}" holds ${held.length === 1 ? `a "${held[0]?.use ?? 'node'}"` : `${held.length} nodes`} in its picture slot, which takes one "image", "avatar" or "colour-area" chip.`, where, 'Put one "image" or "avatar" in the button, the picture that is the button, or a "colour-area" with "shape": "chip" and no "badwords". Words go in its label.'));
}

function announce(card: Card, node: CompositionNode, where: string, out: Problem[]): void {
  const text = given(node.text?.['text']);
  const says = given(node.props?.['says']);
  if (text === says) {
    out.push(
      error(
        'IR170',
        text ? `An "announce" in "${card.name}" is given both "text" and "says", so it is not clear which it reads aloud.` : `An "announce" in "${card.name}" is given neither "text" nor "says", so it has nothing to read aloud.`,
        where,
        text ? 'Keep one: "text" for words of its own, or "says" for the words of a part, as "@handle.name".' : 'Give it "text", the words to read aloud, or "says", a part whose words it reads, as "@handle.name".',
      ),
    );
  }
}

function markCurrent(card: Card, node: CompositionNode, use: BehaviourUse, where: string, out: Problem[]): void {
  const current = given(use.with?.['current']);
  const last = use.with?.['last'] === true || isBind(use.with?.['last']);
  if (current === last) {
    out.push(
      error(
        'IR171',
        current ? `"mark-current" on "${node.use ?? ''}" in "${card.name}" is given both "current" and "last", so two things say which item is current.` : `"mark-current" on "${node.use ?? ''}" in "${card.name}" is given neither "current" nor "last", so it marks nothing.`,
        where,
        current ? 'Keep one: "current", the key of the current item, or "last": true, when the last item is current, as in a trail.' : 'Give it "current", the key of the current item, or "last": true, when the last item is the current one.',
      ),
    );
  }
}
