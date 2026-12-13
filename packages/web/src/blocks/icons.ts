import type { IconNode } from '@inregister/definition';
import { currentDefinition } from '../defaults.ts';
import type { WebIconSet } from '../definition.ts';

const SVG = 'http://www.w3.org/2000/svg';

/*
 * The classes are written out whole, so Tailwind's scan finds them. A line set is stroked and a fill set is filled.
 * `rtl:-scale-x-100` turns a symbol round in a language read right to left.
 */
const LINE = 'ir:fill-none ir:stroke-current ir:stroke-(length:--icon-line) ir:size-full';
const FILL = 'ir:fill-current ir:size-full';
const LINE_FLIPPED = 'ir:fill-none ir:stroke-current ir:stroke-(length:--icon-line) ir:size-full ir:rtl:-scale-x-100';
const FILL_FLIPPED = 'ir:fill-current ir:size-full ir:rtl:-scale-x-100';

function drawSet(which: string, data: WebIconSet, nodes: readonly IconNode[], flipped: boolean): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  const look = data.style === 'line' ? (flipped ? LINE_FLIPPED : LINE) : flipped ? FILL_FLIPPED : FILL;
  // The set's class lets the brand's CSS show the one set it draws from. A pin is always shown.
  svg.setAttribute('class', `${which} ${look}`);
  svg.setAttribute('viewBox', data.viewBox);
  svg.setAttribute('focusable', 'false');
  // Only the listed elements and attributes reach the page. The check refuses anything else when a set is registered.
  for (const [tag, attributes] of nodes) {
    const part = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) part.setAttribute(name, value);
    if (data.style === 'line') {
      part.setAttribute('stroke-linecap', 'round');
      part.setAttribute('stroke-linejoin', 'round');
    }
    svg.append(part);
  }
  return svg;
}

/**
 * Draws one symbol, by name, from the brand's icon set. It is hidden from screen readers.
 * A block that gives it meaning adds the spoken label itself.
 *
 * A plain name (`close`, or the shared `x`) draws once for every set that has it, and the brand's own CSS shows the one
 * it uses, so server drawing is right for every brand. A pinned name (`material:close`) draws that one set, always.
 * A name nothing has, or a definition with no icons, gives an empty box of icon size.
 */
/** A value a record holds as its own. A name such as "constructor" must find nothing, not a built-in function. */
function own<T>(record: Readonly<Record<string, T>> | undefined, key: string): T | undefined {
  return record !== undefined && Object.hasOwn(record, key) ? record[key] : undefined;
}

export function drawIcon(name: string): HTMLElement {
  const box = document.createElement('span');
  box.setAttribute('data-ir-icon', name);
  box.setAttribute('class', 'ir:inline-flex ir:size-ir-icon ir:shrink-0');
  box.setAttribute('aria-hidden', 'true');
  const icons = currentDefinition()?.icons;
  if (icons === undefined) return box;
  const colon = name.indexOf(':');
  if (colon > 0) {
    const set = name.slice(0, colon);
    const bare = name.slice(colon + 1);
    const data = own(icons.sets, set);
    const nodes = own(data?.icons, name) ?? own(data?.icons, bare);
    if (data !== undefined && nodes !== undefined) box.append(drawSet('ir-set-pinned', data, nodes, data.flip.includes(name)));
    return box;
  }
  const shared = own(icons.aliases, name) ?? name;
  for (const [set, data] of Object.entries(icons.sets)) {
    const nodes = own(data.icons, shared);
    if (nodes !== undefined) box.append(drawSet(`ir-set-${set}`, data, nodes, data.flip.includes(shared)));
  }
  return box;
}

/**
 * Dresses a drawn icon in one use's own steps: `size` a step of the icon scale in place of the brand's one icon size, and
 * `tone` a step of the tone scale in place of the colour of the words beside it. An empty step leaves the icon as drawn.
 * Each class reads a brand setting, so nothing is typed in.
 */
export function stepIcon(icon: HTMLElement, size: string, tone: string): HTMLElement {
  if (size !== '') {
    icon.classList.remove('ir:size-ir-icon');
    icon.classList.add(`ir-iconsize-${size}`);
  }
  if (tone !== '') icon.classList.add(`ir-icontone-${tone}`);
  return icon;
}

/**
 * The words of a label with an icon beside them (0020), for a block whose label may carry one. With no icon it is the words
 * alone, as a text node. With one, the words sit in a span and the icon goes before them (`start`) or after them (`end`).
 * The icon is hidden from a screen reader, is drawn at the brand's icon size in the colour of the words, and the label is named by its words alone.
 */
export function withIcon(words: string, icon: string, place: 'start' | 'end'): Node[] {
  if (icon === '') return [document.createTextNode(words)];
  const text = document.createElement('span');
  text.textContent = words;
  const drawn = drawIcon(icon);
  return place === 'end' ? [text, drawn] : [drawn, text];
}
