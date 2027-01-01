/**
 * Waking a page a server drew a little at a time (issue 422). The browser wakes every atom of one name as that name is defined,
 * and a page has thousands of atoms, so waking them all in one turn held a slow phone still for a tenth of a second and more.
 * Here the names are defined a few at a time, those nearest the top of the page first, and the browser may paint and answer a
 * press between them. The page is then drawn over its atoms in one turn, as before.
 *
 * An atom that can raise an event is not woken early, since nothing hears it before the page is drawn: a calendar says its month as
 * it wakes. Some raise only at a press or a later change, and may: a button, whose early press is remembered elsewhere (issue 410),
 * a link, which the browser follows by itself, an open row of a table and a masonry's columns. A heading, an avatar and a bar raise only
 * with a setting on them, and wake early without it.
 *
 * What a person may have changed is not woken early either: a field, and a window. A field draws its control again as it wakes, so it
 * wakes in the turn that keeps what was typed (issue 410), and a window opened early is handed over in that turn too. A name wakes
 * in the whole document at once, so that goes for the fields and windows of every page a server drew on it (0149).
 */
import { blockTag, defineRegistered, registeredBlocks } from '../blocks/register.ts';
import { drawingWith } from '../defaults.ts';
import type { WebDefinition } from '../definition.ts';
import { ownValue } from '../own.ts';
import { dropSheet, lookOver } from './as-drawn.ts';
import { afterPaint } from './steps.ts';
import { checkStylesheets } from '../stylesheet.ts';

/** How long one turn defines atoms before it lets the browser in, in milliseconds. One name more may run past it. */
const TURN = 12;
/** How many atoms do sums ahead. Each has a turn, and a page with a great many would wait for them all. */
const AHEAD = 4;
const PRESSED: ReadonlySet<string> = new Set(['button', 'link', 'outside-link', 'table', 'masonry']);
/** Atoms that raise nothing without this setting. One on the page that has it waits, and so its name does. */
const RAISES_WITH: Readonly<Record<string, string>> = { heading: 'pressable', avatar: 'src', bar: 'pinpast' };
const HELD = 'input, select, textarea, dialog, [contenteditable]';

/** The page and the shadow roots of its parts. */
const rootsOf = (page: ParentNode): ParentNode[] => [page, ...[...page.querySelectorAll('[data-ir-part]')].flatMap(part => (part.shadowRoot === null ? [] : rootsOf(part.shadowRoot)))];

/** The names still to be defined that may wake before the page is drawn, in the order they come on it. None when it has none. */
function sleeping(page: ParentNode, entries: WebDefinition['entries']): string[] {
  const waiting = new Set([...registeredBlocks().keys()].map(blockTag).filter(tag => customElements.get(tag) === undefined));
  if (waiting.size === 0) return [];
  const found = new Set<string>();
  const quiet = (name: string): boolean => {
    const card = ownValue(entries, name);
    return PRESSED.has(name) || (card !== undefined && Object.keys(card.events ?? {}).length === 0);
  };
  const held = new Set([...registeredBlocks().keys()].filter(name => !quiet(name)).map(blockTag));
  const mine = rootsOf(page);
  // A name wakes in the whole document at once, so a setting is looked for in every page a server drew on it.
  const all = new Set([...mine, ...rootsOf(document)]);
  for (const [name, setting] of Object.entries(RAISES_WITH)) {
    const tag = blockTag(name);
    if ([...all].every(root => root.querySelector(`${tag}[${setting}]`) === null)) held.delete(tag);
  }
  for (const root of mine) for (const element of root.querySelectorAll('*')) if (waiting.has(element.localName)) found.add(element.localName);
  for (const root of all) {
    // The atom a control is in is the nearest one round it.
    for (const control of root.querySelectorAll(HELD)) {
      for (let at: Element | null = control; at !== null; at = at.parentElement) {
        if (!waiting.has(at.localName)) continue;
        held.add(at.localName);
        break;
      }
    }
  }
  const first = [...found].filter(tag => !held.has(tag));
  // The names this page does not have come last. There is nothing of theirs to wake, but each still has to be defined.
  return first.length === 0 ? [] : [...first, ...[...waiting].filter(tag => !found.has(tag) && !held.has(tag))];
}

/** Lets the browser paint, and answer a press, before what comes next. */
export const nextTurn = (): Promise<void> => {
  const { scheduler } = globalThis as { scheduler?: { yield?: () => Promise<void> } };
  return scheduler?.yield === undefined ? new Promise(resolve => setTimeout(resolve)) : scheduler.yield();
};

/**
 * Defines the atoms on `page` over several turns, and settles when the page can be drawn. Nothing when there are none to wake,
 * so a page drawn in the browser, or a second one a server drew, is drawn at once. `still` says whether it is still wanted.
 */
export function wakeInTurns(page: ParentNode, definition: WebDefinition, still: () => boolean): Promise<void> | undefined {
  const tags = sleeping(page, definition.entries);
  if (tags.length === 0) return undefined;
  // Blocks laid out by the server's stylesheet wake first, so it can go as soon as a bar has the page styled again.
  const laidOut = new Set([...page.querySelectorAll('[data-ir-server]')].map(block => block.localName));
  tags.sort((one, other) => Number(laidOut.has(other)) - Number(laidOut.has(one)));
  return (async () => {
    const stopWaiting = dropSheet(page);
    try {
      await nextTurn();
      // The first atom to wake looks at the page's stylesheets, which is a turn's work by itself. After this it has been done.
      if (still()) checkStylesheets();
      for (let from = -Infinity; tags.length > 0; ) {
        if (performance.now() - from > TURN) {
          await nextTurn();
          if (!still()) return;
          from = performance.now();
        }
        // They look up their icons as they wake, in this page's definition (issue 421).
        drawingWith(definition, () => defineRegistered(customElements, tags.shift()));
      }
      // An atom that waits for the page may still have sums to do from what the server drew, which write nothing.
      const sums = [...registeredBlocks()].flatMap(([name, element]) => {
        const { ahead } = element as { ahead?: (drawn: Element) => void };
        return ahead === undefined ? [] : [...page.querySelectorAll(blockTag(name))].map(one => () => ahead(one));
      });
      for (const sum of sums.slice(0, AHEAD)) {
        await nextTurn();
        if (!still()) return;
        try {
          sum();
        } catch {
          // Such as a calendar in a language there is not. The atom says so itself as it wakes, and the page still has to be drawn.
        }
      }
      await nextTurn();
      if (!still()) return;
      lookOver(page);
      // The page is styled for what has woken, a bar's room among it, before it is drawn over, and not in one go with that (issue 445).
      await new Promise<void>(resolve => afterPaint(resolve));
    } finally {
      stopWaiting();
    }
    await nextTurn();
  })();
}
