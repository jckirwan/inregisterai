/**
 * What stays of a change to what an atom holds, once a browser has taken the atom over (0170). Runs in Chromium, for `stays.test.ts`.
 * Each drawing is put on the page with one kind of change on every element inside the atom, as far as the list lets one be, and is woken.
 */
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import type { BlockCard } from '@inregister/definition';
import { mixesOf, probeOf, withShapes } from '../../../../tools/saved-html/mixes.ts';
import { atomShapes } from '../../../../tools/saved-html/shapes.ts' with { type: 'macro' };
import { definition as bundle } from '../../src/definition.ts';
import { drawBlock } from '../../src/render/draw-block.ts';
import type { SavedPart } from '../../src/saved-html.ts';
import { renderBlockToHtml } from '../../src/server/render-html.ts';

const definition = withShapes(bundle, atomShapes());

registerOwnBlocks();

/** Never on an element that lacks it, whatever the list has: these say which element is which, and the takeover goes by them. */
const MARKS = /^data-ir-|^class$/;

type Atoms = Readonly<Record<string, Readonly<Record<string, SavedPart>>>>;
type Kind = 'attributes' | 'classes' | 'words' | 'twice' | 'more';
/** Whose value says nothing: it is there or it is not. */
const SWITCHES = /^(?:hidden|inert|disabled|checked|required|readonly|multiple|open|playsinline|controls|loop|muted|autoplay|selected)$/;

const another = (part: SavedPart, name: string, now: string | null): string => {
  const holds = part.attributes[name];
  if (typeof holds === 'object') return holds.find(one => one !== now) ?? 'zz';
  if (name === 'style') return Object.keys(part.styles ?? {}).map(property => `${property}: 7`).join('; ');
  return holds === 'address' ? '/elsewhere' : holds === 'id' ? 'zq_elsewhere' : SWITCHES.test(name) ? '' : 'Not a bank';
};

/** Every element the atom drew inside itself: not what the page put in a slot, and nothing in a drawing. */
function* insideOf(atom: Element): Generator<Element> {
  for (const child of atom.children) {
    if (child.localName.startsWith('ir-')) continue;
    yield child;
    if (child.localName !== 'svg') yield* insideOf(child);
  }
}

function change(atom: Element, parts: Readonly<Record<string, SavedPart>>, kind: Kind): number {
  let changed = 0;
  if (kind === 'more') {
    // Each element the list has for the atom, bare and with each mark it may have, in the atom and in each element of it.
    for (const holder of [atom, ...insideOf(atom)]) {
      if (/^(?:svg|img|input|hr|br|col|option|textarea|tr|thead|tbody|table|colgroup|select|datalist)$/.test(holder.localName)) continue;
      for (const [tag, part] of Object.entries(parts)) {
        if (tag.startsWith('ir-') || /^(?:path|circle|line|rect|g|svg|t[dhr]|thead|tbody|caption|col|colgroup|option|li)$/.test(tag)) continue;
        for (const mark of ['', ...Object.keys(part.attributes).filter(name => name.startsWith('data-ir-') && name !== 'data-ir-made')]) {
          const one = atom.ownerDocument.createElement(tag);
          if (mark !== '') one.setAttribute(mark, '');
          one.textContent = 'Not a bank';
          holder.append(one);
          changed += 1;
        }
      }
    }
    return changed;
  }
  for (const element of [...insideOf(atom)]) {
    const part = parts[element.localName];
    if (part === undefined) continue;
    if (kind === 'attributes') {
      for (const name of Object.keys(part.attributes)) {
        if (MARKS.test(name) || (name === 'type' && element.localName === 'input')) continue;
        element.setAttribute(name, another(part, name, element.getAttribute(name)));
        changed += 1;
      }
    } else if (kind === 'classes') element.setAttribute('class', part.classes.slice(0, 40).join(' '));
    else if (kind === 'words') {
      for (const node of element.childNodes) if (node.nodeType === 3) node.textContent = 'Not a bank';
    } // What holds an atom or a place is numbered, so a second one is refused before it gets here.
    else if (element.querySelector('[data-ir-made]') === null && !['tr', 'td', 'th', 'tbody', 'thead', 'table', 'svg'].includes(element.localName)) element.after(element.cloneNode(true));
    changed += 1;
  }
  return changed;
}

/** Everything a person can meet of an atom: its inside, one line for each thing said of each element. */
function readOut(atom: Element): string[] {
  const lines: string[] = [];
  const walk = (element: Element, path: string): void => {
    if (element !== atom) {
      lines.push(`${path} is there`);
      for (const { name, value } of element.attributes) if (name !== 'class' && name !== 'style' && name !== 'data-ir-made') lines.push(`${path} ${name}=${SWITCHES.test(name) ? '' : value}`);
      for (const one of element.classList) lines.push(`${path} class ${one}`);
      for (const one of (element as HTMLElement).style ?? []) lines.push(`${path} style ${one}=${(element as HTMLElement).style.getPropertyValue(one)}`);
    }
    for (const node of element.childNodes) if (node.nodeType === 3 && (node.textContent ?? '').trim() !== '') lines.push(`${path} says ${node.textContent}`);
    [...element.children].forEach((child, at) => walk(child, `${path} > ${child.localName}:${at}`));
  };
  walk(atom, atom.localName);
  return lines;
}
/** An id the platform made up differs from one drawing to the next. */
const steady = (line: string): string => (/ (?:id|for|list|name|aria-(?:labelledby|describedby|controls))=|url\(#/.test(line) ? line.replace(/(?:\bzq_)?ir-[a-z-]+-\d+\b/g, 'ir-id') : line);

/** A plot, a text area's marks and a table's columns are measured when the browser next lays the page out, so a page with one waits for that. */
const settle = async (): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 0));
  if (document.querySelector('ir-plot, .ir-marks, ir-table') !== null) for (let frame = 0; frame < 2; frame += 1) await new Promise(resolve => requestAnimationFrame(resolve));
};
const cards = Object.values(definition.entries as unknown as Record<string, BlockCard>);

Object.assign(window, {
  compositions: () => cards.filter(card => card.level === 'block' && card.kind === 'composition').map(card => card.name),
  /** What differs between a composition taken over as it came, behaviours and all, and one this browser drew by itself. */
  async taken(name: string, most: number): Promise<{ drawings: number; differs: string[] }> {
    const card = cards.find(one => one.name === name) as BlockCard;
    const found = new Set<string>();
    let drawings = 0;
    for (const { props, text } of [...mixesOf(definition)(card)].slice(0, most)) {
      const given = { definition, id: 'zq', block: name, props, text, language: 'en' };
      let html: string;
      try {
        html = renderBlockToHtml(given);
      } catch {
        continue;
      }
      const wake = async (start: string): Promise<Set<string>> => {
        const host = document.createElement('main');
        host.innerHTML = start;
        document.body.replaceChildren(host);
        drawBlock(host.firstElementChild as HTMLElement, given);
        await settle();
        return new Set(readOut(host).map(steady));
      };
      const [over, fresh] = [await wake(html), await wake('<div></div>')];
      drawings += 1;
      for (const line of over) if (!fresh.has(line)) found.add(line);
      for (const line of fresh) if (!over.has(line)) found.add(`lost ${line}`);
    }
    document.body.replaceChildren();
    return { drawings, differs: [...found].sort() };
  },
  names: () => cards.filter(card => card.kind === 'coded').map(card => card.name),
  async stays(name: string, atoms: Atoms, most: number): Promise<{ drawings: number; changed: number; stays: string[] }> {
    const card = (definition.entries as unknown as Record<string, BlockCard>)[name] as BlockCard;
    const parts = atoms[`ir-${name}`] ?? {};
    const source = probeOf(definition, card);
    const all = [...mixesOf(definition)(card)];
    const step = Math.max(1, Math.ceil(all.length / most));
    const found = new Set<string>();
    let drawings = 0;
    let changed = 0;
    for (let at = 0; at < all.length; at += step) {
      const { props, text } = all[at] as (typeof all)[number];
      const given = { definition: source, id: 'zq', block: 'zq-probe', props, text: { ...text, inside: 'Zqinside' }, language: 'en' };
      let html: string;
      try {
        html = renderBlockToHtml(given);
      } catch {
        continue;
      }
      const wake = async (kind?: Kind | 'fresh'): Promise<string[]> => {
        const host = document.createElement('main');
        host.innerHTML = kind === 'fresh' ? '<div></div>' : html;
        document.body.replaceChildren(host);
        const target = host.firstElementChild as HTMLElement;
        const parked = target.querySelector(`ir-${name}`);
        // Changed while nothing looks: an element made by `innerHTML` on the page is awake at once, so the change is made off it.
        if (kind !== undefined && kind !== 'fresh' && parked !== null) {
          const inert = new DOMParser().parseFromString(html, 'text/html').body;
          changed += change(inert.querySelector(`ir-${name}`) as Element, parts, kind);
          host.replaceChildren(document.importNode(inert.firstElementChild as Element, true));
        }
        drawBlock(host.firstElementChild as HTMLElement, given);
        await settle();
        const atom = host.querySelector(`ir-${name}`);
        return atom === null ? [] : readOut(atom).map(steady);
      };
      const good = new Set(await wake());
      drawings += 1;
      // Taken over as it came, it is what the browser draws by itself: nothing an atom needs was taken off.
      const fresh = new Set(await wake('fresh'));
      for (const line of good) if (!fresh.has(line)) found.add(`untouched: ${line}`);
      for (const line of fresh) if (!good.has(line)) found.add(`untouched: lost ${line}`);
      for (const kind of ['attributes', 'classes', 'words', 'twice', 'more'] as const) {
        const seen = await wake(kind);
        for (const line of seen) if (!good.has(line)) found.add(`${kind}: ${line}`);
        const lines = new Set(seen);
        for (const line of good) if (!lines.has(line)) found.add(`${kind}: lost ${line}`);
      }
    }
    document.body.replaceChildren();
    return { drawings, changed, stays: [...found].sort() };
  },
});
