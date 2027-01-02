import { rowAt } from './row-places.ts';
import { FIRST_ROWS, held as longRows, loadWindowed } from './windowed-load.ts';
import type { Strip } from './windowed.ts';
import { isSafeAddress } from '../address.ts';
import { IrBlock, reflect } from './base.ts';
import { extras, loadExtras } from './data-tree-extras-load.ts';
import { asData, byValue, chainOf, columnsOf, listIn, move, parse, rowsOfData, shown, tickStates, toggleTick, type Shown, type Tick, type TreeNode } from './data-tree-model.ts';
import { FIELD_BASE, FIELD_CLASSES, fieldLook, markRequired, reaches, wireControl } from './field.ts';
import { drawIcon, stepIcon } from './icons.ts';
import { nextId } from './ids.ts';
import { focusedIn } from './root.ts';

const ROW = 'ir:ir-tree-row ir:ir-focus-inset ir:rounded-ir-control';
const QUIET = 'ir:text-ir-size-small ir:text-ir-muted';

/** Words a person sees at a row's end are part of its name (WCAG 2.5.3), so such a row is named by everything it shows. */
function nameEnd(row: HTMLElement, box: HTMLElement): void {
  const walker = document.createTreeWalker(box, 4 /* text nodes; a server's document has no NodeFilter */);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (node.textContent?.trim() !== '' && node.parentElement?.closest('[aria-hidden="true"], [hidden], [popover], .ir\\:sr-only') === null) return row.removeAttribute('aria-labelledby');
  }
}

/**
 * `ir-data-tree`: a tree of any depth drawn from nested data, as rows or as columns, standing on the page or opened from a
 * field. It is one stop of the Tab key: the arrows go through the rows, open and fold them, Enter chooses and Space ticks.
 * With `move`, Alt and the arrows move a row, as do dragging it, and pressing its grip and then another row.
 *
 * The slot `ends` takes any blocks, one for each row named in `endrows`, in order; each stands at the end of its row (0216).
 *
 * With `rename`, the button `renamebutton` changes the words of the row in hand in place, as F2 and a double press on a row do. With `removelabel` on a field that takes several,
 * each is a tag with a button that takes it away (0255). With `choosebranch` a press on a branch chooses it as it opens it,
 * and `depth` is how many levels are shown.
 *
 * In a field (`drop`) focus stays on the field and `aria-activedescendant` names the row the keys are on. It holds a
 * person's own choice, ticks, open rows and moves until the page gives new ones. It raises `select`, `tick`, `open` and
 * `move`. With no label nothing is drawn.
 */
export class IrDataTree extends IrBlock {
  /**
   * A tree that is a field draws with the page: a server's HTML leaves out what its hidden input holds, so a form sent before a turn
   * would send nothing, and what was typed in its search box before it woke goes back only once it has drawn.
   */
  protected override get ownTurn(): boolean {
    return !this.#is('drop');
  }
  static readonly observedAttributes = [
    'arrow', 'endplace', 'tracking', 'iconsize', 'label', 'items', 'data', 'longrows', 'layout', 'select', 'selected', 'tick', 'ticked', 'open', 'foldby', 'openon', 'move', 'lines', 'find', 'first', 'last',
    'drop', 'search', 'shows', 'endrows', 'name', 'required', 'readonly', 'disabled', 'reason', 'maxwidth', 'fullwidth', 'boxheight', 'density', 'size', 'labelsize', 'indent', 'tap',
    'choosebranch', 'depth', 'rename', 'renamelabel', 'renamebutton', 'removelabel', 'removed', 'expandicon', 'collapseicon',
    'branchicon', 'openicon', 'leaficon', 'aftericon', 'arrowicon', 'look', 'labelunseen', 'placeholder', 'clear', 'hint', 'moved', 'loading', 'none', 'outside',
  ] as const;

  declare label: string;
  declare items: unknown;
  declare data: unknown;
  declare selected: unknown;
  declare ticked: unknown;
  declare open: unknown;
  declare endrows: unknown;

  /** The rows' end blocks stay in their rows, so a list that changes is handed over in order. */
  protected override readonly takesHeld = true;
  /** The blocks of the slot `ends`, the rows they are for, and the box each stands in at the end of its row. */
  #endBlocks: (HTMLElement | undefined)[] = [];
  #endValues: string[] = [];
  #ends = new Map<string, HTMLElement>();

  #roots: TreeNode[] = [];
  #all = new Map<string, TreeNode>();
  #source: readonly unknown[] = [];
  /** What the page last gave for each list, so a person's own choice holds until it gives a new one. */
  #given: Record<string, string> = {};
  #selected: string[] = [];
  #ticked: string[] = [];
  #open = new Set<string>();
  /** The row the keys are on. */
  #active = '';
  /** The open row whose column was opened last. */
  #column = '';
  #up = false;
  /** What has been typed in the field to look rows up. */
  #typed = '';
  /** The row whose words are being changed. */
  #renaming = '';
  /** The open rename box: the words it began with, and how to close it with nothing committed. */
  #box: { readonly was: string; readonly letGo: () => void } | undefined;
  /** The field's tags, by value. */
  #tags = new Map<string, HTMLElement>();
  /** The row picked up to be moved by pressing another. */
  #carried = '';
  #heard = new Set<string>();
  #parts = new Map<string, HTMLElement>();
  /** The rows drawn, by value, and the columns, so what stays is not taken out: focus stays, and a link pressed still goes. */
  #rows = new Map<string, HTMLElement>();
  /** Long rows (0213): which are mounted, and every one that is shown, mounted or not. */
  #strip: Strip | undefined;
  #shown: readonly Shown[] = [];
  #groups: HTMLElement[] = [];
  #id = '';

  #part<K extends keyof HTMLElementTagNameMap>(name: string, tag: K): HTMLElementTagNameMap[K] {
    let part = this.#parts.get(name);
    if (part === undefined || part.localName !== tag) {
      // What a server drew is taken over, with what it holds, which each draw puts right.
      const drawn = this.querySelector(`[data-ir-part="${name}"]`);
      const next = this.claim(drawn, tag);
      next.dataset['irPart'] = name;
      if (drawn !== next) drawn?.remove();
      part?.remove();
      this.#parts.set(name, (part = next));
    }
    return part as HTMLElementTagNameMap[K];
  }

  #is(name: string): boolean {
    return this.getAttribute(name) === 'true';
  }

  #says(name: string): string {
    return this.getAttribute(name) ?? '';
  }

  #take(name: 'selected' | 'ticked' | 'open', now: string[]): string[] {
    const value: unknown = this[name];
    const list = listIn(value).map(String);
    const key = JSON.stringify(list);
    if (this.#given[name] === key) return now;
    this.#given[name] = key;
    return list;
  }

  /** Reads the rows and the lists the page gives. */
  #read(): void {
    const data: unknown = this.data;
    const items: unknown = this.items;
    const bounds = { first: this.#says('first'), last: this.#says('last'), outside: this.#says('outside'), depth: Number(this.#says('depth')) || 0 };
    const key = JSON.stringify([bounds, typeof data === 'string' ? data : '', typeof items === 'string' ? items : '']);
    const source = [items, data, key];
    if (source.some((one, index) => one !== this.#source[index])) {
      this.#source = source;
      this.#roots = parse(data === '' ? items : rowsOfData(data), bounds);
      this.#all = byValue(this.#roots);
    }
    this.#selected = this.#take('selected', this.#selected);
    this.#ticked = this.#take('ticked', this.#ticked);
    const open = this.#take('open', [...this.#open]);
    if (open.length !== this.#open.size || open.some(one => !this.#open.has(one))) {
      this.#open = new Set(open);
      this.#column = open.at(-1) ?? this.#column;
    }
    if (this.#active === '' || !this.#all.has(this.#active)) {
      const first = this.#all.get(this.#selected[0] ?? '') ?? this.#roots[0];
      this.#active = first?.value ?? '';
      // The way to a chosen row is open when the tree is first drawn.
      for (const node of chainOf(first).slice(0, -1)) this.#open.add(node.value);
      if (first?.parent !== undefined) this.#column = first.parent.value;
    }
  }

  protected override update(): void {
    const label = this.#says('label');
    if (label === '') {
      this.replaceChildren();
      this.dataset['irMissing'] = 'label';
      return;
    }
    delete this.dataset['irMissing'];
    const drop = this.#is('drop');
    this.paint(`ir:flex ir:flex-col ir:gap-ir-1 ir:min-w-0 ir:font-ir-body ${this.looks(['size']) || 'ir:text-ir-size-body'} ir:text-ir-ink ${this.looks(['tracking'])} ${fieldLook(this)} ${reaches(this.space(['maxwidth']), this.#is('fullwidth'))}`);
    // What a server drew from rows handed to it is left until they are handed over here, and so is one with ends until it is
    // said which rows they are for.
    if (this.#parts.size === 0 && ((this.items === '' && this.data === '' && this.querySelector('[role="treeitem"]') !== null) || (this.querySelector('[data-ir-end] > *') !== null && listIn(this.endrows).length === 0)) && this.leftToDrawer()) return;
    this.#read();
    // New rows under an open box: where its row is gone or says something else, what was typed is not for it.
    if (this.#box !== undefined && this.#all.get(this.#renaming)?.label !== this.#box.was) this.#letGo();
    // A server's page has the ids its rows were drawn with, so they are kept.
    this.#id = this.#id || (/^(.*ir-datatree-\d+)-label$/.exec(this.querySelector('[data-ir-part="label"]')?.id ?? '')?.[1] ?? nextId('ir-datatree'));

    const name = this.#part('label', 'span');
    name.id = `${this.#id}-label`;
    const titled = this.scaleStep('labelsize', '');
    name.className = this.#is('labelunseen') ? 'ir:sr-only' : `${titled === '' ? 'ir:text-ir-size-small' : `ir-size-${titled}`} ir:font-medium`;
    // Carried as the atom's own variables, which the rows' rules read.
    const indent = this.scaleStep('indent', '');
    const tap = this.scaleStep('tap', '');
    if (indent !== '') this.style.setProperty('--ir-indent', `var(--space-${indent})`);
    else this.style.removeProperty('--ir-indent');
    if (tap !== '') this.style.setProperty('--ir-row', `var(--tap-${tap})`);
    else this.style.removeProperty('--ir-row');
    // The words, and after them at most the mark of a required field.
    const [words, ...rest] = name.childNodes;
    if (words?.nodeType !== 3 || words.textContent !== label || rest.length > 1 || rest.some(node => !(node instanceof Element && node.hasAttribute('data-ir-required')))) name.textContent = label;
    markRequired(name, drop && this.#is('required'));

    const tree = this.#part('tree', 'div');
    tree.id = `${this.#id}-tree`;
    const none = this.#part('none', 'p');
    none.className = `${QUIET} ir:m-0`;
    const status = this.#part('said', 'span');
    status.className = 'ir:sr-only';
    status.setAttribute('role', 'status');
    // What a server left in it was never announced here.
    if (status.childElementCount > 0) status.replaceChildren();
    this.#takeEnds();
    // The code for renaming and tags is here before either is first asked of it.
    if ((this.#is('rename') || this.#says('removelabel') !== '') && extras.held === undefined) loadExtras(() => (this.isConnected ? this.redraw() : undefined));
    const parts: HTMLElement[] = [name];
    if (drop) parts.push(this.#field(name.id, tree.id));
    const panel = this.#part('panel', 'div');
    const tall = this.space(['boxheight']);
    const box = `${tall} ${tall === '' ? '' : 'ir:max-h-(--ir-box-height)'} ir:overflow-auto ir:min-w-0`;
    panel.className = drop
      ? `ir:absolute ir:top-full ir:start-0 ir:z-30 ir:min-w-full ${tall === '' ? 'ir:max-h-[60dvh]' : ''} ir:ir-frame-field ir:rounded-ir-control ir:bg-ir-field-surface ir:p-ir-1 ${box}`
      : box;
    panel.hidden = drop && !this.#up;
    this.fillWith(panel, [tree, none]);
    // Under the field, which the panel hangs from.
    const holder = this.#part('holder', 'div');
    holder.className = 'ir:relative ir:min-w-0';
    this.fillWith(holder, drop ? [parts.pop()!, panel] : [panel]);
    parts.push(holder);
    // One press renames the row in hand (0255): a phone has no F2, and a double press is nobody's to find (0165).
    const renames = this.#says('renamebutton');
    if (this.#is('rename') && renames !== '') {
      const button = this.#part('rename', 'button');
      button.type = 'button';
      button.className = 'ir:ir-focus ir:ir-tree-hit ir:rounded-ir-control ir:self-start ir:bg-transparent ir:border-0 ir:cursor-pointer ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink ir:underline';
      button.hidden = this.#is('readonly') || this.#is('disabled');
      this.setText(button, renames);
      parts.push(button);
    }
    const hint = this.#says('hint');
    if ((this.#is('move') || this.#is('rename')) && hint !== '') {
      const note = this.#part('hint', 'span');
      note.id = `${this.#id}-hint`;
      note.className = 'ir:sr-only';
      this.setText(note, hint);
      parts.push(note);
    }
    parts.push(status);
    if (this.#endBlocks.length > 0) {
      // Blocks of rows that are folded away or looked past wait here, out of sight.
      const waiting = this.#part('ends', 'span');
      waiting.hidden = true;
      parts.push(waiting);
    }
    // The reason a disabled block shows is the base's, and stays last.
    const note = this.#is('disabled') ? this.querySelector(':scope > [data-ir-reason]') : null;
    this.#place(this, note === null ? parts : [...parts, note as HTMLElement]);
    this.#draw();
    this.#listen();
  }

  /** The field a tree opens from: a button, or with `search` a box to type in. It keeps the focus, and names the row in hand. */
  #field(labelled: string, tree: string): HTMLElement {
    // A span, and the panel always in a box of its own, so the first box in the tree is the same with `drop` and without.
    const row = this.#part('field', 'span');
    row.className = 'ir:flex ir:items-center ir:gap-ir-1';
    const search = this.#is('search');
    const control = this.#part('control', search ? 'input' : 'button') as HTMLInputElement | HTMLButtonElement;
    const density = this.scaleStep('density', '');
    control.className = `${FIELD_CLASSES} ir:flex ir:flex-wrap ir:items-center ir:gap-ir-1 ir:text-start ir:cursor-pointer ${density === '' ? '' : `ir-density-${density}`}`;
    const text = this.#words();
    // Tags with a button each need a box round the field: a button cannot stand inside the one that opens the tree.
    const words_ = this.#says('removelabel');
    const held = words_ !== '' && (this.#is('tick') || this.#says('select') === 'many') ? extras.held : undefined;
    const box = held === undefined ? undefined : this.#part('tags', 'span');
    const placeholder = this.#says('placeholder');
    if (control instanceof HTMLInputElement) {
      control.type = 'text';
      control.autocomplete = 'off';
      control.setAttribute('aria-autocomplete', 'list');
      const said = box === undefined ? text.join(', ') : '';
      const value = this.#up ? this.#typed : said;
      if (control.value !== value) control.value = value;
      control.placeholder = this.#up ? said || placeholder : box !== undefined && text.length > 0 ? '' : placeholder;
      control.readOnly = this.#is('readonly') || this.#is('disabled');
    } else {
      control.type = 'button';
      const many = this.#is('tick') || this.#says('select') === 'many';
      const words = (text.length === 0 ? [placeholder] : many ? text : [text.join(', ')]).map((one, index) => {
        const chip = document.createElement('span');
        chip.className = text.length === 0 ? 'ir:text-ir-muted' : many ? 'ir:ir-tree-chip ir:rounded-ir-control ir:px-ir-2 ir:text-ir-size-small' : 'ir:min-w-0 ir:wrap-anywhere';
        chip.textContent = one;
        if (index > 0) chip.dataset['irNext'] = '';
        return chip;
      });
      // With tags beside it, the button still says what it holds.
      if (box !== undefined && text.length > 0) {
        const all = document.createElement('span');
        all.className = 'ir:sr-only';
        all.textContent = text.join(', ');
        words.splice(0, words.length, all);
      }
      const arrow = drawIcon(this.#says('arrowicon') || 'down');
      arrow.classList.add('ir:ms-auto');
      this.fillWith(control, [...words, arrow]);
    }
    control.id = control.id || `${this.#id}-control`;
    control.setAttribute('role', 'combobox');
    control.setAttribute('aria-haspopup', 'tree');
    control.setAttribute('aria-controls', tree);
    control.setAttribute('aria-expanded', String(this.#up));
    control.setAttribute('aria-labelledby', labelled);
    this.pass(control, 'aria-required', this.#is('required') ? 'true' : null);
    this.pass(control, 'aria-readonly', this.#is('readonly') ? 'true' : null);
    const field = this.#says('name');
    if (field !== '') wireControl(control, field);
    control.toggleAttribute('data-ir-framed', box !== undefined);
    if (box !== undefined) {
      control.className = 'ir:flex ir:flex-1 ir:items-center ir:gap-ir-1 ir:min-w-24 ir:min-h-ir-tap ir:border-0 ir:bg-transparent ir:p-0 ir:outline-hidden ir:text-start ir:cursor-pointer ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink';
    }
    const parts: HTMLElement[] = [control];
    const clear = this.#says('clear');
    // Always there when the tree can be cleared, so showing it never moves the field and loses its focus.
    if (clear !== '') {
      const button = this.#part('clear', 'button');
      button.type = 'button';
      button.className = 'ir:ir-focus ir:ir-tree-hit ir:rounded-ir-control ir:bg-transparent ir:border-0 ir:cursor-pointer ir:text-ir-muted';
      button.setAttribute('aria-label', clear);
      this.fillWith(button, [drawIcon('close')]);
      button.hidden = text.length === 0 || this.#is('readonly') || this.#is('disabled');
      parts.push(button);
    }
    if (field !== '') {
      const sent = this.#part('value', 'input');
      sent.type = 'hidden';
      sent.name = field;
      sent.value = (this.#is('tick') ? this.#ticked : this.#selected).join(',');
      parts.push(sent);
    }
    if (box === undefined) this.fillWith(row, parts);
    else {
      box.className = `${FIELD_BASE} ir:flex ir:flex-1 ir:flex-wrap ir:items-center ir:gap-ir-1 ir:py-ir-1 ${density === '' ? '' : `ir-density-${density}`}`;
      box.setAttribute('data-ir-field-box', '');
      const off = this.#is('readonly') || this.#is('disabled');
      const chosen = this.#is('tick') ? this.#tops() : this.#selected.flatMap(value => this.#all.get(value) ?? []);
      const words = this.#words();
      const chips = held!.tags(box, chosen.map((node, index) => ({ value: node.value, label: words[index]! })), words_, this.#id, this.#tags);
      for (const chip of chips) (chip.lastElementChild as HTMLElement).hidden = off;
      // Only what is out of place moves, so the control keeps the keys.
      this.#place(box, [...chips, control, ...(parts.length > 1 && parts[1]!.localName === 'button' ? [parts[1]!] : [])]);
      this.#place(row, [box, ...parts.filter(one => one.localName === 'input' && (one as HTMLInputElement).type === 'hidden')]);
    }
    return row;
  }

  /** The words of what is chosen or ticked, as the field shows them: of a ticked branch, the branch alone. */
  #words(): string[] {
    const path = this.#says('shows') === 'path';
    const words = (node: TreeNode): string => (path ? chainOf(node).map(one => one.label).join(' / ') : node.label);
    if (!this.#is('tick')) return this.#selected.flatMap(value => this.#all.get(value) ?? []).map(words);
    return this.#tops().map(words);
  }

  /** The ticked rows, of a ticked branch the branch alone, so a list of them says each thing once. */
  #tops(): TreeNode[] {
    const states = tickStates(this.#roots, new Set(this.#ticked));
    return [...states].filter(([node, state]) => state === 'true' && (node.parent === undefined || states.get(node.parent) !== 'true')).map(([node]) => node);
  }

  /** The rows, made anew. A row that says the same as the one drawn is kept, so nothing on the page changes. */
  #draw(): void {
    const tree = this.#parts.get('tree');
    if (tree === undefined) return;
    const columns = this.#says('layout') === 'columns';
    const find = this.#is('drop') ? this.#typed : this.#says('find');
    const rows: Shown[][] = columns && find.trim() === '' ? columnsOf(this.#roots, this.#all.get(this.#column)) : [shown(this.#roots, this.#open, find)];
    const flat = rows.flat();
    if (flat.length > 0 && !flat.some(one => one.node.value === this.#active)) {
      // A row folded over the one in hand takes it.
      this.#active = chainOf(this.#all.get(this.#active)).reverse().find(node => flat.some(one => one.node === node))?.value ?? flat[0]!.node.value;
    }
    const states = this.#is('tick') ? tickStates(this.#roots, new Set(this.#ticked)) : undefined;
    const held = focusedIn(this);
    const had = held !== null && tree.contains(held as Node);
    // Columns stay whole: each is one branch's rows.
    const wants = this.#is('longrows') && !columns;
    if (wants && this.#strip === undefined) {
      if (longRows.windowed !== undefined) this.#strip = new longRows.windowed.Strip(() => this.#draw());
      else loadWindowed(() => (this.isConnected ? this.#draw() : undefined));
    }
    const long = wants ? this.#strip : undefined;
    // Until the code for long rows is here, the first rows stand for them.
    let mounted: number[] | undefined = wants ? flat.slice(0, FIRST_ROWS).map((_, index) => index) : undefined;
    if (long !== undefined) {
      if (flat.length !== this.#shown.length) long.forget();
      this.#shown = flat;
      const chosen = new Set(this.#selected);
      const at = flat.findIndex(one => one.node.value === this.#active);
      mounted = long.pick(flat.length, flat.flatMap((one, index) => (chosen.has(one.node.value) || (at >= 0 && Math.abs(index - at) <= 12) ? [index] : [])));
    }
    // The rows and columns a server drew are kept where they say the same.
    if (this.#rows.size === 0) {
      for (const row of tree.querySelectorAll<HTMLElement>('[role="treeitem"][data-value]')) this.#rows.set(row.dataset['value'] ?? '', row);
    }
    const drawnGroups = columns && this.#groups.length === 0 ? [...tree.children].filter(child => child.getAttribute('role') === 'group') : [];
    // A row being renamed is left as it is, so its box keeps the keys and what is typed.
    const made = (mounted === undefined ? flat : mounted.map(index => flat[index]!)).map(one => (one.node.value === this.#renaming && this.#rows.get(one.node.value)) || this.#keep(this.#row(one, states)));
    this.#placeEnds(made);
    this.#rows = new Map(made.map(row => [row.dataset['value'] ?? '', row]));
    if (columns) {
      let at = 0;
      this.#groups.length = rows.length;
      const groups = rows.map((column, index) => {
        const group = (this.#groups[index] ??= this.claim(drawnGroups[index], 'div'));
        group.setAttribute('role', 'group');
        group.className = 'ir:flex ir:flex-col ir:min-w-40 ir:shrink-0';
        const above = column[0]?.node.parent;
        this.pass(group, 'aria-label', index > 0 ? above?.label : null);
        this.#place(group, made.slice(at, (at += column.length)));
        return group;
      });
      tree.className = 'ir:flex ir:gap-ir-2 ir:overflow-x-auto';
      this.#place(tree, groups);
    } else {
      tree.className = 'ir:flex ir:flex-col';
      this.#place(tree, made);
    }
    if (long !== undefined && mounted !== undefined) {
      long.hold(mounted.map((index, at) => ({ index, nodes: [made[at]!] })), {
        count: flat.length,
        words: index => flat[index]?.node.label ?? '',
        reveal: index => {
          long.asked = index;
          this.#draw();
          return this.#rowOf(flat[index]?.node.value ?? '');
        },
      });
      for (const row of made) {
        const place = rowAt(row)!;
        row.style.marginBlockStart = place.before > 0.5 ? `${Math.round(place.before)}px` : '';
        row.style.marginBlockEnd = place.after > 0.5 ? `${Math.round(place.after)}px` : '';
      }
    }
    tree.setAttribute('role', 'tree');
    tree.setAttribute('aria-labelledby', `${this.#id}-label`);
    this.pass(tree, 'aria-multiselectable', this.#says('select') === 'many' ? 'true' : null);
    tree.hidden = flat.length === 0;
    const none = this.#parts.get('none')!;
    none.hidden = flat.length > 0 || this.#says('none') === '';
    this.setText(none, flat.length > 0 ? '' : this.#says('none'));
    const active = this.#rowOf(this.#active);
    // The button says which row it renames, and that a link or an unavailable row is not renamed.
    const renames = this.#parts.get('rename');
    if (renames !== undefined) {
      this.pass(renames, 'aria-describedby', active?.id ?? null);
      this.pass(renames, 'aria-disabled', active === undefined || active.localName === 'a' || this.#all.get(this.#active)?.off === true ? 'true' : null);
    }
    if (this.#is('drop')) {
      const control = this.#parts.get('control');
      if (control !== undefined) this.pass(control, 'aria-activedescendant', this.#up && active !== undefined ? active.id : null);
      if (this.#up) active?.scrollIntoView?.({ block: 'nearest' });
    } else if (had && active?.contains(focusedIn(this)) !== true) active?.focus();
  }

  /** The row already drawn, saying what the new one says. */
  #keep(made: HTMLElement): HTMLElement {
    const old = this.#rows.get(made.dataset['value'] ?? '');
    if (old === undefined || old.localName !== made.localName) return made;
    // One row each: two of the same value are two rows.
    this.#rows.delete(made.dataset['value'] ?? '');
    for (const name of old.getAttributeNames()) if (!made.hasAttribute(name)) old.removeAttribute(name);
    for (const name of made.getAttributeNames()) this.pass(old, name, made.getAttribute(name));
    const end = old.querySelector<HTMLElement>(':scope > [data-ir-end]');
    if (end === null) this.fillWith(old, [...made.childNodes]);
    else {
      // The box at the end stays where it is, so focus inside it is not lost.
      const rest = [...old.childNodes].filter(node => node !== end);
      const wanted = [...made.childNodes];
      if (rest.length !== wanted.length || !wanted.every((node, at) => rest[at]!.isEqualNode(node))) {
        for (const node of rest) node.remove();
        for (const node of wanted) old.insertBefore(node, end);
      }
    }
    return old;
  }

  // The base does not draw again for the first hand-over, and a tree that woke over a server's HTML has by then drawn its rows
  // without the blocks of their ends. So it draws once more for a block that stands nowhere in it.
  override takeHeld(nodes: readonly Node[]): boolean {
    const first = this.held === undefined;
    const took = super.takeHeld(nodes);
    if (first && nodes.some(node => node instanceof HTMLElement && !this.contains(node))) this.redraw();
    return took;
  }

  #takeEnds(): void {
    const from: readonly Node[] = this.held ?? [...this.querySelectorAll('[data-ir-slot="ends"]')].filter(node => node.closest(this.localName) === this);
    // The drawer marks a slot only on an atom with more than one, so what it holds here with no mark is an end too.
    const blocks = from.filter((node): node is HTMLElement => node instanceof HTMLElement && (node.getAttribute('data-ir-slot') ?? (this.held === undefined ? '' : 'ends')) === 'ends');
    this.#endValues = listIn(this.endrows).map(String);
    if (this.held !== undefined || blocks.length > 0) this.#endBlocks = blocks;
    else if (this.#endBlocks.length === 0) {
      // Over a server's page, until the blocks are handed over, each is the one at the end of its row.
      const at = new Map([...this.querySelectorAll<HTMLElement>('[role="treeitem"] > [data-ir-end] > *')].filter(node => node.localName.startsWith('ir-')).map(node => [node.parentElement!.parentElement!.dataset['value'], node]));
      if (at.size > 0) this.#endBlocks = this.#endValues.map(value => at.get(value));
    }
  }

  #endOf(value: string): HTMLElement | undefined {
    const at = this.#endValues.indexOf(value);
    return at < 0 ? undefined : this.#endBlocks[at];
  }

  /** Puts each row's block at its end. Only the row in hand lets Tab into it, so the tree stays one stop. */
  #placeEnds(rows: readonly HTMLElement[]): void {
    const holder = this.#parts.get('ends');
    const placed = new Set<HTMLElement>();
    for (const row of rows) {
      const value = row.dataset['value'] ?? '';
      const block = this.#endOf(value);
      // A server's page may hold anything under the mark, so only a box that is the one made here, on a row that has an end,
      // is taken over, and every other goes.
      const made = document.createElement('span');
      made.setAttribute('data-ir-end', '');
      made.className = `ir:flex ir:items-center ir:gap-ir-2 ir:ps-ir-2${this.#says('endplace') === 'words' ? '' : ' ir:ms-auto'}`;
      const ends = [...row.querySelectorAll<HTMLElement>(':scope > [data-ir-end]')];
      const ours = this.#ends.get(value);
      const drawn = this.#endValues.includes(value) ? ends.find(one => one.localName === 'span' && one.getAttributeNames().length === 2 && one.getAttribute('data-ir-end') === '' && one.getAttribute('class') === made.className) : undefined;
      // Until the drawer has said what the slot holds, a server's end stays as it is.
      const box = block === undefined ? (ours === undefined && this.held === undefined ? drawn : undefined) : (ours ?? drawn ?? made);
      for (const one of ends) if (one !== box) one.remove();
      if (block === undefined || box === undefined) continue;
      this.#ends.set(value, box);
      if (box.firstChild !== block || box.childNodes.length !== 1) box.replaceChildren(block);
      if (box.parentNode !== row) row.append(box);
      nameEnd(row, box);
      placed.add(block);
      const on = value === this.#active;
      for (const part of box.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]')) {
        if (!on && part.getAttribute('tabindex') !== '-1') {
          part.tabIndex = -1;
          part.dataset['irHeld'] = '';
        } else if (on && part.dataset['irHeld'] !== undefined) {
          part.removeAttribute('tabindex');
          delete part.dataset['irHeld'];
        }
      }
    }
    for (const block of this.#endBlocks) if (block !== undefined && !placed.has(block) && holder !== undefined && block.parentNode !== holder) holder.append(block);
    // Once the blocks are handed over, nothing else waits there.
    if (holder !== undefined && this.held !== undefined) this.keepOnly(holder, ...this.#endBlocks);
  }

  /** Puts these in this order, moving only what is out of place. */
  #place(container: HTMLElement, nodes: readonly HTMLElement[]): void {
    nodes.forEach((node, index) => {
      if (container.childNodes[index] !== node) container.insertBefore(node, container.childNodes[index] ?? null);
    });
    while (container.childNodes.length > nodes.length) container.lastChild!.remove();
  }

  #row({ node, level, place, size, goesOn }: Shown, states: Map<TreeNode, Tick> | undefined): HTMLElement {
    const branch = node.children.length > 0 || node.more;
    const open = branch && (this.#says('layout') === 'columns' ? chainOf(this.#all.get(this.#column)).includes(node) : this.#open.has(node.value) || (this.#word() !== '' && node.children.length > 0));
    const link = node.href !== '' && !node.off && isSafeAddress(node.href);
    const row = document.createElement(link ? 'a' : 'div') as HTMLElement;
    if (link) row.setAttribute('href', node.href);
    const drop = this.#is('drop');
    row.id = `${this.#id}-row-${encodeURIComponent(node.value.replace(/\p{Surrogate}/gu, one => `~${one.charCodeAt(0).toString(16)}`))}`;
    row.dataset['value'] = node.value;
    row.className = link ? `${ROW} ir:no-underline ir:text-ir-ink` : ROW;
    row.setAttribute('role', 'treeitem');
    row.setAttribute('aria-level', String(level));
    row.setAttribute('aria-posinset', String(place));
    row.setAttribute('aria-setsize', String(size));
    if (branch) row.setAttribute('aria-expanded', String(open));
    if (this.#says('select') !== '') row.setAttribute('aria-selected', String(this.#selected.includes(node.value)));
    if (states !== undefined) row.setAttribute('aria-checked', states.get(node) ?? 'false');
    if (node.off) row.setAttribute('aria-disabled', 'true');
    const waiting = open && node.more && node.children.length === 0;
    if (waiting) row.setAttribute('aria-busy', 'true');
    if (drop) {
      if (this.#up && node.value === this.#active) row.dataset['active'] = '';
    } else row.tabIndex = node.value === this.#active ? 0 : -1;

    const mark = (at: string, child?: Node): HTMLElement => {
      const span = document.createElement('span');
      span.dataset['at'] = at;
      span.setAttribute('aria-hidden', 'true');
      if (child !== undefined) span.append(child);
      return span;
    };
    const columns = this.#says('layout') === 'columns';
    if (!columns) {
      const lines = this.#is('lines');
      for (let step = 1; step < level; step += 1) {
        const guide = mark('guide');
        if (lines) guide.dataset['line'] = step === level - 1 ? (goesOn[step] ? 'tee' : 'end') : goesOn[step] ? 'pass' : '';
        row.append(guide);
      }
      // Before the box: the arrow, turned down when open.
      // With `arrow: none` the branch's own symbols say whether it is open, and no room is kept for an arrow.
      if (this.#says('arrow') !== 'none') row.append(mark('arrow', branch ? this.#arrow(open) : undefined));
    }
    if (states !== undefined) row.append(mark('box'));
    const icon = this.#says(branch ? (open && this.#says('openicon') !== '' ? 'openicon' : 'branchicon') : 'leaficon');
    if (icon !== '') row.append(this.#sized(drawIcon(icon)));
    const words = document.createElement('span');
    words.className = 'ir:min-w-0 ir:wrap-anywhere';
    words.textContent = node.label;
    row.append(words);
    // A row with a block at its end is named by its own words, not by what the block holds.
    const ended = this.#endOf(node.value) !== undefined;
    const named: HTMLElement[] = [words];
    if (node.detail !== '') {
      const detail = document.createElement('span');
      const tone = /^[a-z][a-z0-9-]*$/.test(node.tone) ? `ir-tone-${node.tone}` : 'ir:text-ir-muted';
      detail.className = `ir:text-ir-size-small ir:wrap-anywhere ${tone}`;
      detail.textContent = node.detail;
      row.append(detail);
      named.push(detail);
    }
    const after = this.#says('aftericon');
    if (after !== '') row.append(this.#sized(drawIcon(after)));
    if (waiting && this.#says('loading') !== '') {
      const loading = document.createElement('span');
      loading.className = QUIET;
      loading.textContent = this.#says('loading');
      row.append(loading);
    }
    if (node.off && node.reason !== '') {
      const why = document.createElement('span');
      why.className = QUIET;
      why.textContent = node.reason;
      row.append(why);
      named.push(why);
    }
    if (columns && branch) {
      const arrow = mark('arrow', this.#arrow(false));
      arrow.classList.add('ir:ms-auto');
      row.append(arrow);
    }
    if (this.#is('move') && !drop && !node.off) {
      // A grip to drag by, or to press and then press where the row goes.
      const grip = mark('grip', drawIcon('menu'));
      grip.classList.add('ir:ms-auto');
      if (this.#carried === node.value) row.dataset['carried'] = '';
      row.append(grip);
      row.draggable = !this.#is('readonly');
      if (this.#says('hint') !== '') row.setAttribute('aria-describedby', `${this.#id}-hint`);
    }
    if (this.#is('rename') && !drop && !node.off && !link && this.#says('hint') !== '') row.setAttribute('aria-describedby', `${this.#id}-hint`);
    if (ended) {
      named.forEach((part, at) => (part.id = `${row.id}-name${at}`));
      row.setAttribute('aria-labelledby', named.map(part => part.id).join(' '));
    }
    return row;
  }

  /** The mark of a folded or open branch: the brand's, or the one the use names. */
  #arrow(open: boolean): HTMLElement {
    return this.#sized(drawIcon(this.#says(open ? 'collapseicon' : 'expandicon') || (open ? 'down' : 'next')));
  }

  /** An icon of a row, at the step of the icon scale this use names, or at the brand's own size. */
  #sized(icon: HTMLElement): HTMLElement {
    return stepIcon(icon, this.scaleStep('iconsize', ''), '');
  }

  /** Changes a row's words in place (0255). */
  #rename(node: TreeNode): void {
    const row = this.#rowOf(node.value);
    if (!this.#is('rename') || this.#is('drop') || this.#is('readonly') || this.#is('disabled') || node.off || this.#renaming !== '' || row === undefined || row.localName === 'a') return;
    const words = row.querySelector(':scope > span.ir\\:wrap-anywhere:not([data-at])');
    if (words === null || extras.held === undefined) return;
    this.#renaming = node.value;
    const dragged = row.draggable;
    row.draggable = false;
    const letGo = extras.held.rename(words, node.label, this.#says('renamelabel'), (label, byKey) => {
      // The row as it is now: the page may have read its rows again while the box was open.
      const now = this.#all.get(node.value) ?? node;
      this.#box = undefined;
      this.#renaming = '';
      row.draggable = dragged;
      const changed = label !== null && label !== '' && label !== now.label;
      if (changed) {
        // Its value is kept with it, so a row told apart by its words stays the same row.
        now.label = label;
        now.raw = { ...now.raw, value: now.value, label };
      }
      // The box goes, and the row is drawn again.
      row.querySelector(':scope > input')?.remove();
      this.#rows.delete(node.value);
      this.#draw();
      if (byKey) this.#rowOf(node.value)?.focus();
      if (changed) this.raise('rename', { value: node.value, label, items: asData(this.#roots) });
    });
    this.#box = {
      was: node.label,
      letGo: () => {
        letGo();
        row.draggable = dragged;
      },
    };
  }

  /** Closes the rename box with nothing committed. Its row is drawn anew. */
  #letGo(): void {
    if (this.#box === undefined) return;
    this.#box.letGo();
    this.#box = undefined;
    this.#rows.delete(this.#renaming);
    this.#renaming = '';
  }

  disconnectedCallback(): void {
    this.#letGo();
  }

  /** Takes a tag of the field away (0255), and puts the keys on the next one, the one before, or the field. */
  #untag(value: string): void {
    const node = this.#all.get(value);
    if (node === undefined || this.#is('readonly') || this.#is('disabled')) return;
    const at = [...this.#tags.keys()].indexOf(value);
    if (this.#is('tick')) this.#tick(node);
    else this.#choose(node);
    const left = [...(this.#parts.get('tags')?.querySelectorAll<HTMLElement>('[data-ir-untag]') ?? [])];
    (left[Math.min(Math.max(at, 0), left.length - 1)] ?? this.#parts.get('control'))?.focus();
    const status = this.#parts.get('said');
    if (status !== undefined && this.#says('removed') !== '') status.textContent = `${this.#says('removed')} ${node.label}`;
  }

  #word(): string {
    return (this.#is('drop') ? this.#typed : this.#says('find')).trim();
  }

  #rowOf(value: string): HTMLElement | undefined {
    return [...(this.#parts.get('tree')?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [])].find(row => row.dataset['value'] === value);
  }

  #nodeAt(target: EventTarget | null): TreeNode | undefined {
    const row = target instanceof Element ? target.closest<HTMLElement>('[role="treeitem"]') : null;
    return row !== null && this.contains(row) ? this.#all.get(row.dataset['value'] ?? '') : undefined;
  }

  /** Opens or folds a row. A row with rows still to come asks the page for them. */
  #unfold(node: TreeNode, open: boolean): void {
    if (node.children.length === 0 && !node.more) return;
    const was = this.#says('layout') === 'columns' ? chainOf(this.#all.get(this.#column)).includes(node) : this.#open.has(node.value);
    if (was === open) return;
    if (open) this.#open.add(node.value);
    else this.#open.delete(node.value);
    this.#column = open ? node.value : (node.parent?.value ?? '');
    this.#draw();
    this.raise('open', { value: node.value, open });
  }

  #tick(node: TreeNode): void {
    if (node.off || this.#is('readonly')) return;
    this.#ticked = toggleTick(this.#roots, new Set(this.#ticked), node);
    this.#redrawn();
    const tops = this.#tops();
    this.raise('tick', { value: node.value, values: [...this.#ticked], picked: tops.map(one => ({ key: one.value, label: one.label })), path: this.#path(node), paths: tops.map(one => this.#path(one)) });
  }

  #choose(node: TreeNode): void {
    if (node.off || this.#is('readonly')) return;
    const select = this.#says('select') || (this.#is('drop') ? 'one' : '');
    if (select === 'many') this.#selected = this.#selected.includes(node.value) ? this.#selected.filter(one => one !== node.value) : [...this.#selected, node.value];
    else if (select === 'one') this.#selected = [node.value];
    this.#redrawn();
    const values = select === '' ? [node.value] : [...this.#selected];
    this.raise('select', { value: node.value, values, path: this.#path(node), paths: values.map(value => this.#path(this.#all.get(value))) });
  }

  /** The values from the top row down to one. */
  #path(node: TreeNode | undefined): string[] {
    return chainOf(node).map(one => one.value);
  }

  /** What a press or Enter does with a row. A link goes by itself. */
  #act(node: TreeNode): void {
    this.#active = node.value;
    if (node.off) return this.#draw();
    const branch = node.children.length > 0 || node.more;
    const columns = this.#says('layout') === 'columns';
    const isOpen = columns ? chainOf(this.#all.get(this.#column)).includes(node) : this.#open.has(node.value);
    if (this.#is('tick')) {
      // With rows to choose as well, the words choose, the box ticks and the arrow folds.
      if (this.#says('select') !== '' && this.#says('foldby') === 'arrow' && !this.#is('drop')) this.#choose(node);
      // By the arrow alone, a press on a branch's words ticks it and folds nothing.
      else if (branch && this.#says('foldby') !== 'arrow') this.#unfold(node, columns || !isOpen);
      else this.#tick(node);
      return this.#draw();
    }
    const select = this.#says('select') || (this.#is('drop') ? 'one' : '');
    // By the arrow alone, a press on a branch's words chooses it and folds nothing.
    const chooses = !branch || this.#is('choosebranch') || this.#says('foldby') === 'arrow' || (!this.#is('drop') && select === 'one');
    if (branch && this.#says('foldby') !== 'arrow') this.#unfold(node, columns || !isOpen);
    if (chooses) {
      this.#choose(node);
      if (this.#is('drop') && select === 'one' && !branch) this.#show(false);
    }
    this.#draw();
  }

  /** Draws again what a choice changes: the field's words and the rows. */
  #redrawn(): void {
    if (this.#is('drop')) this.redraw();
    else this.#draw();
  }

  #show(up: boolean): void {
    if (this.#up === up || this.#is('disabled')) return;
    this.#up = up;
    this.#typed = '';
    this.redraw();
  }

  #go(value: string | undefined): void {
    if (value === undefined) return;
    this.#active = value;
    this.#draw();
    if (!this.#is('drop')) this.#rowOf(value)?.focus();
  }

  #moveRow(node: TreeNode, parent: TreeNode | undefined, index: number): void {
    this.#carried = '';
    if (this.#is('readonly') || !move(this.#roots, node, parent, index)) return this.#draw();
    if (parent !== undefined) {
      this.#open.add(parent.value);
      this.#column = parent.value;
    }
    this.#active = node.value;
    this.#draw();
    this.#rowOf(node.value)?.focus();
    const status = this.#parts.get('said');
    if (status !== undefined && this.#says('moved') !== '') status.textContent = `${node.label}: ${this.#says('moved')}`;
    const siblings = parent?.children ?? this.#roots;
    this.raise('move', { value: node.value, parent: parent?.value ?? '', place: siblings.indexOf(node) + 1, items: asData(this.#roots) });
  }

  #onKey = (event: KeyboardEvent): void => {
    const drop = this.#is('drop');
    const control = this.#parts.get('control');
    const fromField = drop && event.target === control;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || (!fromField && this.#nodeAt(event.target) === undefined)) return;
    // A key in a block at the end of a row is that block's.
    if ((event.target as Element).closest('[data-ir-end]') !== null) return;
    const rtl = this.closest('[dir]')?.getAttribute('dir') === 'rtl';
    const [into, out] = rtl ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    const typing = fromField && control?.localName === 'input';
    const { key } = event;
    if (fromField && !this.#up) {
      if (key === 'ArrowDown' || key === 'ArrowUp' || (!typing && (key === 'Enter' || key === ' '))) {
        event.preventDefault();
        this.#show(true);
      }
      return;
    }
    if (fromField && (key === 'Escape' || key === 'Tab')) {
      if (key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
      }
      return this.#show(false);
    }
    const node = fromField ? this.#all.get(this.#active) : this.#nodeAt(event.target);
    if (node === undefined) return;
    if (event.altKey) {
      if (!this.#is('move') || drop) return;
      const siblings = node.parent?.children ?? this.#roots;
      const at = siblings.indexOf(node);
      if (key === 'ArrowUp' && at > 0) this.#moveRow(node, node.parent, at - 1);
      else if (key === 'ArrowDown' && at < siblings.length - 1) this.#moveRow(node, node.parent, at + 2);
      else if (key === out && node.parent !== undefined) this.#moveRow(node, node.parent.parent, (node.parent.parent?.children ?? this.#roots).indexOf(node.parent) + 1);
      else if (key === into && at > 0) this.#moveRow(node, siblings[at - 1], siblings[at - 1]!.children.length);
      else if (key !== into && key !== out && key !== 'ArrowUp' && key !== 'ArrowDown') return;
      event.preventDefault();
      return;
    }
    const columns = this.#says('layout') === 'columns';
    const rows = [...(this.#parts.get('tree')?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [])];
    // In columns, Up and Down stay in their column.
    const near = columns ? rows.filter(row => this.#all.get(row.dataset['value'] ?? '')?.parent === node.parent) : rows;
    const at = near.findIndex(row => row.dataset['value'] === node.value);
    const branch = node.children.length > 0 || node.more;
    const open = columns ? chainOf(this.#all.get(this.#column)).includes(node) : this.#open.has(node.value);
    if (key === 'ArrowDown') this.#go(near[at + 1]?.dataset['value']);
    else if (key === 'ArrowUp') this.#go(near[at - 1]?.dataset['value']);
    else if (key === 'Home' && !typing) this.#go(near[0]?.dataset['value']);
    else if (key === 'End' && !typing) this.#go(near.at(-1)?.dataset['value']);
    else if (key === into) {
      if (branch && !open && !node.off) this.#unfold(node, true);
      else if (open) this.#go(node.children[0]?.value);
      else if (typing) return;
    } else if (key === out) {
      if (open && !columns) this.#unfold(node, false);
      else if (node.parent !== undefined) {
        if (columns) this.#unfold(node.parent, true);
        this.#go(node.parent.value);
      } else if (columns && open) this.#unfold(node, false);
      else if (typing) return;
    } else if (key === 'Enter') {
      if (this.#carried !== '') this.#land(node, 'into');
      else if (!drop && node.href !== '' && !node.off) return;
      else if (drop && this.#is('tick') && !branch) this.#tick(node);
      else this.#act(node);
    } else if (key === ' ' && !typing) {
      if (this.#is('tick')) this.#tick(node);
      // A link is not pressed by Space by itself, and its press does the rest.
      else if (!drop && node.href !== '' && !node.off) this.#rowOf(node.value)?.click();
      else this.#act(node);
    } else if (key === 'F2' && this.#is('rename') && !drop) {
      this.#rename(node);
    } else if (key === 'Escape' && this.#carried !== '') {
      this.#carried = '';
      this.#draw();
    } else if (key.length === 1 && !typing && this.#is('longrows') && this.#says('layout') !== 'columns') {
      const letter = key.toLocaleLowerCase();
      const from = this.#shown.findIndex(one => one.node === node);
      const found = [...this.#shown.slice(from + 1), ...this.#shown.slice(0, from)].find(one => one.node.label.toLocaleLowerCase().startsWith(letter));
      if (found === undefined) return;
      this.#go(found.node.value);
    } else if (key.length === 1 && !typing) {
      const letter = key.toLocaleLowerCase();
      const found = [...near.slice(at + 1), ...near.slice(0, at)].find(row => this.#all.get(row.dataset['value'] ?? '')?.label.toLocaleLowerCase().startsWith(letter));
      if (found === undefined) return;
      this.#go(found.dataset['value']);
    } else return;
    event.preventDefault();
  };

  /** Puts the carried row into the one pressed, or before or after it. */
  #land(on: TreeNode, where: 'into' | 'before' | 'after'): void {
    const node = this.#all.get(this.#carried);
    this.#carried = '';
    if (node === undefined || node === on) return this.#draw();
    const branch = on.children.length > 0 || 'items' in on.raw;
    if (where === 'into' && branch) return this.#moveRow(node, on, on.children.length);
    const siblings = on.parent?.children ?? this.#roots;
    this.#moveRow(node, on.parent, siblings.indexOf(on) + (where === 'before' ? 0 : 1));
  }

  #onClick = (event: MouseEvent): void => {
    const target = event.target as Element;
    const untag = target.closest<HTMLElement>('[data-ir-untag]');
    if (untag !== null && this.contains(untag)) return this.#untag(untag.dataset['irUntag']!);
    if (this.#is('drop')) {
      if (this.#parts.get('clear')?.contains(target)) {
        this.#selected = [];
        this.#ticked = [];
        this.redraw();
        this.#parts.get('control')?.focus();
        this.raise(this.#is('tick') ? 'tick' : 'select', { value: '', values: [], path: [], paths: [] });
        return;
      }
      if (this.#parts.get('control')?.contains(target)) return this.#show(this.#is('search') ? true : !this.#up);
    }
    if (this.#parts.get('rename')?.contains(target)) {
      const chosen = this.#all.get(this.#active);
      return chosen === undefined ? undefined : this.#rename(chosen);
    }
    const node = this.#nodeAt(target);
    if (node === undefined || target.closest('[data-ir-end]') !== null) return;
    const at = target.closest<HTMLElement>('[data-at]')?.dataset['at'];
    if (this.#carried !== '') {
      event.preventDefault();
      return this.#land(node, at === 'grip' ? 'after' : 'into');
    }
    if (at === 'grip' && !this.#is('readonly')) {
      event.preventDefault();
      this.#carried = node.value;
      this.#active = node.value;
      return this.#draw();
    }
    // In columns the arrow opens by itself only where a press on the words folds nothing.
    const columns = this.#says('layout') === 'columns';
    if (at === 'arrow' && (!columns || this.#says('foldby') === 'arrow')) {
      event.preventDefault();
      this.#active = node.value;
      if (!node.off) this.#unfold(node, columns || !this.#open.has(node.value));
      return this.#draw();
    }
    if (at === 'box') {
      event.preventDefault();
      this.#active = node.value;
      return this.#tick(node);
    }
    this.#act(node);
  };

  /** Where a dragged row would go: before or after a row, or into it over its middle. */
  #where(event: DragEvent): 'into' | 'before' | 'after' {
    const row = (event.target as Element).closest('[role="treeitem"]')!;
    const box = row.getBoundingClientRect();
    const part = box.height === 0 ? 0.5 : (event.clientY - box.top) / box.height;
    return part < 0.3 ? 'before' : part > 0.7 ? 'after' : 'into';
  }

  #listen(): void {
    const add = <K extends keyof HTMLElementEventMap>(key: string, type: K, run: (event: HTMLElementEventMap[K]) => void): void => {
      if (this.#heard.has(key)) return;
      this.#heard.add(key);
      this.addEventListener(type, run);
    };
    add('keydown', 'keydown', this.#onKey);
    add('click', 'click', this.#onClick);
    if (this.#is('rename')) {
      add('dblclick', 'dblclick', event => {
        const node = this.#nodeAt(event.target);
        if (node !== undefined && (event.target as Element).closest('[data-at], [data-ir-end]') === null) this.#rename(node);
      });
    }
    add('focusin', 'focusin', event => {
      const node = this.#nodeAt(event.target);
      if (node === undefined || this.#is('drop') || node.value === this.#active) return;
      this.#active = node.value;
      this.#draw();
    });
    if (this.#is('drop')) {
      add('focusout', 'focusout', event => {
        if (!(event.relatedTarget instanceof Node && this.contains(event.relatedTarget))) this.#show(false);
      });
      // A press in the list leaves the focus on the field.
      add('mousedown', 'mousedown', event => {
        if (this.#parts.get('panel')?.contains(event.target as Node)) event.preventDefault();
      });
      add('input', 'input', event => {
        event.stopPropagation();
        const control = this.#parts.get('control') as HTMLInputElement;
        // Typed over a closed field, only the new letter is looked for, not the chosen words.
        this.#typed = this.#up ? control.value : ((event as InputEvent).data ?? '');
        this.#up = true;
        this.redraw();
      });
      // The box's own `select`, for text marked in it, is not the tree's.
      add('select', 'select', event => {
        if (event.target === this.#parts.get('control')) event.stopPropagation();
      });
      add('change', 'change', event => {
        if (event.target !== this) event.stopPropagation();
      });
    }
    // Hover opens a branch where the use asks for it, as well as a press and the arrows do.
    if (this.#says('openon') === 'hover') {
      add('pointerover', 'pointerover', event => {
        if (event.pointerType !== 'mouse' || this.#says('openon') !== 'hover') return;
        const node = this.#nodeAt(event.target);
        if (node !== undefined && !node.off) this.#unfold(node, true);
      });
    }
    if (this.#is('move')) {
      add('dragstart', 'dragstart', event => {
        const node = this.#nodeAt(event.target);
        if (node === undefined || node.off || this.#is('readonly') || this.#is('disabled')) return event.preventDefault();
        this.#carried = node.value;
        event.dataTransfer?.setData('text/plain', node.label);
      });
      add('dragover', 'dragover', event => {
        if (this.#carried === '' || this.#nodeAt(event.target) === undefined) return;
        event.preventDefault();
        const row = (event.target as Element).closest<HTMLElement>('[role="treeitem"]')!;
        const where = this.#where(event);
        if (row.dataset['drop'] === where) return;
        for (const one of this.querySelectorAll('[data-drop]')) one.removeAttribute('data-drop');
        row.dataset['drop'] = where;
      });
      add('drop', 'drop', event => {
        const node = this.#nodeAt(event.target);
        if (node === undefined || this.#carried === '') return;
        event.preventDefault();
        this.#land(node, this.#where(event));
      });
      add('dragend', 'dragend', () => {
        this.#carried = '';
        this.#draw();
      });
    }
  }
}

reflect(IrDataTree);
