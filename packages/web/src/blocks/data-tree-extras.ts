/**
 * What `ir-data-tree` does that few trees ask for (0255): renaming a row in place, and tags in its field that can each be
 * taken away. Loaded when a tree first says `rename` or `removelabel`, so a page without one never takes it.
 */
import { drawIcon } from './icons.ts';

/** One ticked or chosen row, as its tag says it. */
export interface Tagged {
  readonly value: string;
  readonly label: string;
}

const CHIP = 'ir:ir-tree-chip ir:rounded-ir-control ir:inline-flex ir:items-center ir:gap-ir-1 ir:ps-ir-2 ir:text-ir-size-small';
const OFF = 'ir:ir-focus ir:ir-tree-hit ir:rounded-ir-control ir:bg-transparent ir:border-0 ir:p-0 ir:cursor-pointer ir:text-ir-ink';

/**
 * The tags of a field, one for each row, each with a button that takes it away. A tag already there is kept, so focus on its
 * button stays. Tags no longer wanted are taken out here; the caller places the rest.
 */
export function tags(box: HTMLElement, rows: readonly Tagged[], words: string, id: string, kept: Map<string, HTMLElement>): HTMLElement[] {
  const wanted = new Set(rows.map(row => row.value));
  for (const [value, chip] of kept) {
    if (wanted.has(value)) continue;
    chip.remove();
    kept.delete(value);
  }
  // What a server drew, or an earlier drawing left, is made anew.
  for (const chip of box.querySelectorAll(':scope > [data-ir-tag]')) if (![...kept.values()].includes(chip as HTMLElement)) chip.remove();
  return rows.map((row, index) => {
    let chip = kept.get(row.value);
    if (chip === undefined) {
      chip = document.createElement('span');
      chip.className = CHIP;
      chip.dataset['irTag'] = '';
      const said = document.createElement('span');
      said.className = 'ir:wrap-anywhere';
      const off = document.createElement('button');
      off.type = 'button';
      off.className = OFF;
      off.dataset['irUntag'] = row.value;
      off.append(drawIcon('close'));
      // Delete and Backspace do what the button does.
      off.addEventListener('keydown', event => {
        if (event.key !== 'Delete' && event.key !== 'Backspace') return;
        event.preventDefault();
        if (!event.repeat) off.click();
      });
      chip.append(said, off);
      kept.set(row.value, chip);
    }
    const [said, off] = chip.children as unknown as [HTMLElement, HTMLElement];
    said.id = `${id}-tag${index}`;
    if (said.textContent !== row.label) said.textContent = row.label;
    off.setAttribute('aria-label', `${words} ${row.label}`);
    return chip;
  });
}

/**
 * A box in place of a row's words, to type new ones in. Enter or leaving it keeps them and Escape does not. `done` is told
 * once, with the new words or with nothing, and whether the keys were in the box, so they can go back to the row.
 */
export function rename(words: Element, was: string, name: string, done: (label: string | null, byKey: boolean) => void): () => void {
  const input = document.createElement('input');
  input.type = 'text';
  input.value = was;
  input.autocomplete = 'off';
  input.setAttribute('aria-label', name);
  input.className = 'ir:ir-focus ir:ir-frame-field ir:rounded-ir-control ir:bg-ir-field-surface ir:text-ir-ink ir:font-ir-body ir:text-ir-size-body ir:px-ir-2 ir:min-w-0 ir:flex-1';
  let over = false;
  const end = (label: string | null, byKey: boolean): void => {
    if (over) return;
    over = true;
    done(label, byKey);
  };
  // The box's keys, presses and events are its own, never the tree's or the page's.
  for (const type of ['click', 'dblclick', 'input', 'change', 'select', 'dragstart']) input.addEventListener(type, event => event.stopPropagation());
  input.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return;
    event.preventDefault();
    end(event.key === 'Enter' ? input.value.trim() : null, true);
  });
  // A box taken off the page blurs on its way out. A turn later it is gone or let go, and nothing is committed.
  input.addEventListener('blur', () => queueMicrotask(() => { if (input.isConnected) end(input.value.trim(), false); }));
  words.replaceWith(input);
  input.focus();
  input.select();
  // Lets the box go: nothing typed in it is committed after this.
  return () => {
    over = true;
    input.remove();
  };
}
