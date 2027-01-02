import { nextId } from './ids.ts';
import { openRuns, whenSettled } from './runs.ts';
import { checkStylesheets } from '../stylesheet.ts';
import { EARLY, HOLD, MOVED, PAINTED, TAKEN, type Turn } from './early.ts';
import { markAtom } from '../atoms.ts';
import { placeByScreen } from './place.ts';
import { ElementBase } from './element-base.ts';
import { ReasonTip } from './reason-tip.ts';
import { watchBrand } from './brand-watch.ts';

/** Draws a block again from outside its class: for a list or object handed to it, and for a new brand. */
const REDRAW: unique symbol = Symbol('inregister.redraw');

/** What each block was handed as a property that no attribute can hold: a list or an object. */
const handed = new WeakMap<HTMLElement, Map<string, unknown>>();

/** Which of the settings every block shares each class watches. Asked at every draw of every block, so each class is read once. */
const watchedBy = new WeakMap<BlockClass, { readonly tap: boolean; readonly density: boolean; readonly disabled: boolean }>();
function watchedOf(block: BlockClass): { readonly tap: boolean; readonly density: boolean; readonly disabled: boolean } {
  let found = watchedBy.get(block);
  if (found === undefined) {
    const names = block.observedAttributes ?? [];
    watchedBy.set(block, (found = { tap: names.includes('tap'), density: names.includes('density'), disabled: names.includes('disabled') }));
  }
  return found;
}

/** Whether a block still keeps a list or object it was handed, so the page knows to clear it. */
export const holdsHanded = (element: Element, name: string): boolean => handed.get(element as HTMLElement)?.has(name) === true;

/** The class for each number of lines a block's words may take. Written out whole, so Tailwind's scan finds each one. */
const CLAMPS = { '1': 'ir:ir-clamp-1', '2': 'ir:ir-clamp-2', '3': 'ir:ir-clamp-3', '4': 'ir:ir-clamp-4', '5': 'ir:ir-clamp-5', '6': 'ir:ir-clamp-6' } as const;

/** A step's name. It starts with a letter, or is a number, or a size such as `2xl`. So a typed-in length such as `40px` is no step. */
const STEP_NAME = /^(\d+(x[sl])?|[a-z][a-z0-9]*)(-[a-z0-9]+)*$/;

/**
 * The shared base for every coded block.
 *
 * Blocks are standard custom elements in the light DOM. A block reads its props and its text
 * from attributes (or the matching properties), draws semantic HTML, and styles itself with
 * utility classes that resolve to brand settings. A block's source holds no words.
 *
 * On the blocks that draw one real element for the page to point at (the list, the form, the picture), an `id` or an `aria-*` attribute
 * set on the block is handed to that element, because that is the one a screen reader and a label find. The block's own element no longer carries it.
 */
export abstract class IrBlock extends ElementBase {
  #ready = false;
  #painted: readonly string[] = [];
  #target: Element | undefined;
  #watched = false;
  /** One watcher for every block of the page, since a long list has thousands of blocks (issue 362). */
  static #watch: MutationObserver | undefined;
  #kids: MutationObserver | undefined;
  #guard: MutationObserver | undefined;
  #warned = false;

  connectedCallback(): void {
    // A block the page drawer drew off the page is up to date when it first goes on: each change since was drawn as it came.
    // Drawing it again would only take out and put back what it holds (issue 184). It draws again only when it says it must
    // on the page (`drawsOnConnect`), or when the language around it is not the one it drew in. Any later move draws it again.
    const early = this.#early;
    this.#early = false;
    // A block drawn off the page took its properties and its mark there, and is dressed already unless it draws again now.
    // Each row a table brings back connects thousands of them at once (issue 362).
    if (!early) {
      this.#upgrade();
      markAtom(this);
    }
    this.#ready = true;
    if (this.drawsOnBrand) watchBrand(this, block => (block as IrBlock)[REDRAW]());
    const draws = !early || this.drawsOnConnect || this.#languageMoved();
    // One that waits for its turn and is moved meanwhile draws in that turn, and not here too.
    if (draws && this.#holding) this.#owed = true;
    else if (draws) this.update();
    // Where a reason shows is read from the brand around the block, which a block drawn off the page did not have (0120).
    if (draws || this.#madeBlocks) this.#settle();
    // One drawn off the page is not dressed again here, and has yet to be told where its reason shows.
    if (this.getAttribute('reason') !== null) this.#askReason();
    this.#hand();
    // A framework that sets `className` or `id` after the first draw replaces what the block put there, so the block puts it back.
    if (!this.#watched && typeof MutationObserver !== 'undefined') {
      this.#watched = true;
      IrBlock.#watch ??= new MutationObserver(records => {
        for (const block of new Set(records.map(record => record.target as IrBlock))) {
          block.#restore();
          block.#hand();
        }
      });
      IrBlock.#watch.observe(this, { attributes: true });
    }
    // One blocks stylesheet per page (0051): a second copy, or one of another release, is said when a block first meets it.
    checkStylesheets();
  }

  /**
   * Called in place of the two above when the block is moved with `moveBefore`, as a table moves a row (0074). Nothing about
   * the block changed, so nothing is drawn again.
   */
  connectedMoveCallback(): void {}

  /** Puts back any of the block's own classes that the page's framework took off the block. */
  #restore(): void {
    markAtom(this);
    if (this.#tap !== '' && !this.classList.contains(this.#tap)) this.classList.add(this.#tap);
    const all = this[PAINTED]();
    if (all.every(name => this.classList.contains(name))) return;
    this.classList.add(...all);
  }

  /** A disabled radio holds back its arrow keys, since they would choose another. The radio moves on by itself. */
  protected arrowFrom(_key: string): void {}

  /**
   * Calls `run` on the next turn after the page adds, removes or moves a child of the block, so a block that keeps its children where
   * they are (`free` or `keyed`, see the card's `children`) can keep what it mirrors onto them true. `run` must settle: it
   * may change the block's own children, but only when something is out of date, or it would be called again for ever.
   */
  protected watchChildren(run: () => void): void {
    if (this.#kids !== undefined || typeof MutationObserver === 'undefined') return;
    this.#kids = new MutationObserver(() => run());
    this.#kids.observe(this, { childList: true });
  }

  /**
   * For a block whose card says `children: stable`. The block took its children once, so a child the page adds to the block
   * later cannot be placed. This says so once in the console, naming the block, instead of leaving a page that quietly
   * shows the child in the wrong place. `owned` lists the nodes the block put in itself, which are not the page's.
   */
  protected guardChildren(owned: () => readonly (Node | undefined)[]): void {
    if (this.#guard !== undefined || typeof MutationObserver === 'undefined') return;
    this.#guard = new MutationObserver(records => {
      const mine = new Set<Node | undefined>([...owned(), this.#target]);
      const strange = records.flatMap(record => [...record.addedNodes]).filter(node => node instanceof HTMLElement && !mine.has(node) && node.dataset.irWrap === undefined && node.dataset.irReason === undefined);
      if (strange.length === 0 || this.#warned) return;
      this.#warned = true;
      console.warn(
        `InRegisterAi: a child was added to <${this.localName}> after it was drawn. This block takes its children once ("children": "stable"), so it cannot place the new one. Give it one wrapper child and change what is inside that, or draw the block again with a new key.`,
      );
    });
    this.#guard.observe(this, { childList: true });
  }

  /**
   * Draws the block before it is on the page (issue 184). The page drawer calls it, through `drawEarly`, once it has given the
   * block its settings, words and children, so what the block makes, and anything it moves into an element of its own, is made
   * off the page, in the language the drawer names. Going on the page then changes nothing, and no node is taken out and put back
   * as the page first appears.
   */
  [EARLY](language: string | undefined, locale?: string): void {
    if (this.#ready || this.isConnected) return;
    this.#upgrade();
    // Marked off the page, so the browser has no style to work out again for the mark when the block goes on.
    markAtom(this);
    this.#given = language;
    this.#givenLocale = locale;
    this.#ready = true;
    this.#early = true;
    this.update();
    this.#settle();
    this.#hand();
    // A block this one made for itself, such as a navbar's region, draws off the page too, outer ones first.
    for (const inner of this.querySelectorAll('*')) {
      // By its name and not its class: a site's own atom on a server is of another copy of the runtime (#557).
      if (!(EARLY in inner)) continue;
      this.#madeBlocks = true;
      (inner as IrBlock)[EARLY](language, locale);
    }
  }

  /** Whether blocks were inside when it drew off the page. Their controls were drawn after it was dressed, so it is dressed again. */
  #madeBlocks = false;

  /** The language the page drawer said the block is drawn in, for a block drawn before it is on the page. */
  #given: string | undefined;
  /** The same with the page's region (0164), such as `en-NZ`. */
  #givenLocale: string | undefined;

  /** Drawn off the page, and not on the page yet. */
  #early = false;

  /**
   * True for a block that must draw again when it goes on the page, because what it draws depends on being there, such as a
   * dialog that opens as a modal only on the page. Most blocks draw the same wherever they are, and leave it false.
   */
  protected readonly drawsOnConnect: boolean = false;

  /** The language the block last drew in, when it read one (`language()`). */
  #language: string | undefined;
  /** The locale the block last wrote a value for, when it wrote one (`locale()`). */
  #locale: string | undefined;

  /** Whether the language or region around the block is not the one it last drew in, as when it was drawn off the page. */
  #languageMoved(): boolean {
    return (this.#language !== undefined && this.#language !== this.#languageHere()) || (this.#locale !== undefined && this.#locale !== this.#localeHere());
  }

  /** The page calls it when its language or region has changed. A block that read neither, or drew in them already, is left as it is. */
  [MOVED](): void {
    if (this.#languageMoved()) this[REDRAW]();
  }

  #languageHere(): string {
    return this.closest('[lang]')?.getAttribute('lang') || (this.isConnected ? undefined : this.#given) || navigator.language;
  }

  /** The page says its locale beside its `lang`, as `data-ir-locale`, when it has a region. A part with a `lang` of its own has none. */
  #localeHere(): string {
    const around = this.closest('[lang]');
    return around?.getAttribute('data-ir-locale') || (around === null && !this.isConnected ? this.#givenLocale : undefined) || this.#languageHere();
  }

  attributeChangedCallback(_name: string, before: string | null, after: string | null): void {
    // A setting given again with the value it has is no change, so nothing is drawn again (issue 184).
    if (before === after) return;
    // The attribute is the newer of the two, over a list or object handed in before.
    if (after !== null) handed.get(this)?.delete(_name);
    this[REDRAW]();
  }

  /** Draws the block again and dresses it, as a changed setting does. `update` alone leaves a disabled control half undone (issue 375). */
  protected redraw(): void {
    this[REDRAW]();
  }

  /** Whether draws are held back, and whether one was asked for meanwhile. */
  #holding = false;
  #owed = false;

  /**
   * For a block drawn on a server with a list or object, which is not in its HTML: true while the page drawer has yet to hand
   * it over, so the block leaves what the server drew as it is. It then draws again when it has been handed all there is.
   */
  protected leftToDrawer(): boolean {
    if (Reflect.get(this, TAKEN) === true || !this.hasAttribute('data-ir-made')) return false;
    this.#owed = true;
    this.#left = true;
    return true;
  }

  /** Whether what a server drew was left as it is, for the page drawer to hand over the rest. */
  #left = false;
  /**
   * True for a block that takes long to draw over what a server drew, such as a schedule. As a page wakes it is handed all it
   * has with the rest, and draws in a turn of its own just after: what the server drew says the same, and a press is answered
   * in between (issue 445).
   */
  protected get ownTurn(): boolean {
    return false;
  }

  /** What a draw in a turn of its own waits for first, such as code it has yet to load. Nothing for most. */
  protected drawWaits(): Promise<unknown> | undefined {
    return undefined;
  }

  /**
   * Holds the draw for a turn of its own, and gives what makes it. A press or a key inside, or focus coming in, has it made
   * first, so that it is answered: until a block draws over what a server drew, nothing in it hears anything.
   */
  #putOff(): () => Promise<unknown> | undefined {
    this.#holding = true;
    const early = new AbortController();
    let made = false;
    const draw = (): void => {
      if (made) return;
      made = true;
      early.abort();
      this[HOLD](false);
    };
    for (const type of ['pointerdown', 'keydown', 'click', 'focusin']) this.addEventListener(type, draw, { capture: true, signal: early.signal });
    return () => {
      const wait = made ? undefined : this.drawWaits();
      if (wait !== undefined) return wait.then(draw);
      draw();
      return undefined;
    };
  }

  [HOLD](held: boolean, turns?: Turn[]): void {
    this.#holding = held;
    if (held) return;
    if (turns !== undefined && this.ownTurn && this.#left && this.#owed) {
      // Whatever it is told until then, it draws once, with all of it.
      turns.push(this.#putOff());
      return;
    }
    if (!this.#owed) {
      // One that is off and holds other atoms dresses them again: taking each of those over took what was said on its control.
      if (this.flag('disabled') && this.querySelector('[data-ir-made]') !== null) this.#settle();
      return;
    }
    this.#owed = false;
    this[REDRAW]();
  }

  [REDRAW](): void {
    if (!this.#ready) return;
    if (this.#holding) {
      this.#owed = true;
      return;
    }
    this.update();
    this.#settle();
    this.#hand();
  }

  /**
   * A setting given as a property before the element was defined sits on the element itself and hides the block's own. It
   * is taken off and given again, so it reaches the block.
   */
  #upgrade(): void {
    // What sits on the element is a few names at most, and its settings are many, so the few are gone through.
    for (const name of Object.keys(this)) {
      if (!(this.constructor as unknown as BlockClass).observedAttributes?.includes(name) || !(name in (Object.getPrototypeOf(this) as object))) continue;
      const self = this as unknown as Record<string, unknown>;
      const value = self[name];
      delete self[name];
      self[name] = value;
    }
  }

  /**
   * True for a block that reads brand settings in script, such as a chart on a canvas: it is drawn again when the brand
   * changes. A look written as CSS follows the brand by itself.
   */
  protected readonly drawsOnBrand: boolean = false;

  /**
   * Whether the block reads what the page drawer holds in its slots from `held`, in order, in place of its own children. Only
   * a block that moves what it holds into elements of its own needs it, such as a table that puts each cell in a <td>: once a
   * node is in its cell the drawer leaves it there, so the block's children no longer say the order (issue 229).
   */
  protected readonly takesHeld: boolean = false;

  /** What the page drawer holds in the block's slots now, in order, for a block that `takesHeld`. Unset until it is told. */
  protected held: readonly Node[] | undefined;

  /**
   * The page drawer says what it holds in the block's slots now, in order. A block that does not take them ignores it, and
   * gives false: the drawer then places them itself. A block that takes them places them, so a node is never put somewhere
   * else first and then moved again (0074).
   */
  takeHeld(nodes: readonly Node[]): boolean {
    if (!this.takesHeld) return false;
    const before = this.held;
    if (before !== undefined && before.length === nodes.length && before.every((node, index) => node === nodes[index])) return true;
    this.held = [...nodes];
    // The first hand-over is what the block was drawn from, by the drawer or by a server whose HTML is adopted (issue 184), so
    // drawing again would only take out and put back what it holds. A later one is a change: rows sorted, paged or taken away.
    if (before !== undefined) this[REDRAW]();
    return true;
  }

  /**
   * For a block that `takesHeld`: what it has taken off the page whole since this was last asked, such as a table's rows. The
   * page drawer leaves what is inside those where it is, and takes out everything else that went (issue 362).
   */
  takenWhole(): ReadonlySet<Node> {
    return new Set();
  }

  /**
   * Whether `id` and `aria-*` set on the block belong to the element it drew. A block says yes when the drawn element is
   * the one a screen reader or a label should find (the list, the form, the picture). A block that sets its own `aria-*` on itself says no.
   */
  protected readonly handsOn: boolean = false;

  /** Whether `disabled` on this block is for every control it holds, placed in a slot or not, as a set of fields is (0192). */
  protected readonly holdsAll: boolean = false;

  #guarded = false;
  #dressed = false;
  #reasonId = '';
  /** The words that say why it is off, made by this block. */
  #note: HTMLElement | undefined;
  /** What the brand around the block last said of where its reason shows. */
  #byBrand = false;
  /** The blocks that wait to be told it. */
  static #asking = new Set<IrBlock>();
  #tip: ReasonTip | undefined;

  /** More classes for the reason drawn beside a disabled block, such as one that gives it a line of its own. */
  protected readonly reasonClasses: string = '';

  /** Whether a disabled block shows its reason on request: the brand says so in force here (`--reason-place: request`, 0120). */
  protected get reasonOnRequest(): boolean {
    return this.#byBrand;
  }

  /**
   * Asks the brand where the reason shows, once the page being put together now is whole. All the blocks that wait are read
   * before any is written, so the browser styles the page once and not once for each (issue 375). Nothing is painted in between.
   */
  #askReason(): void {
    if (IrBlock.#asking.size === 0) queueMicrotask(() => IrBlock.#tellReasons());
    IrBlock.#asking.add(this);
  }

  static #tellReasons(): void {
    const asking = [...IrBlock.#asking].filter(block => block.isConnected);
    IrBlock.#asking.clear();
    const said = asking.map(block => block.flag('disabled') && typeof getComputedStyle === 'function' && getComputedStyle(block).getPropertyValue('--ir-reason-request').trim() === '1');
    asking.forEach((block, at) => {
      block.#byBrand = said[at]!;
      block.#settle(false);
    });
  }

  /** What the box with the reason opens beside: the button, the tick with its words, or the field's own control. */
  #pressed(): HTMLElement | null {
    const tick = this.querySelector(':scope > label > input')?.parentElement;
    return this.querySelector<HTMLElement>(':scope > button, :scope > a, :scope > div > :is(h2, h3, h4) > button') ?? tick ?? this.querySelector<HTMLElement>('input, select, textarea, summary');
  }

  /**
   * Of what stood after a block's own words in what a server drew: what the page put there. The page drawer numbers all it makes, so
   * beside numbered things the rest is not the page's, such as words written twice in HTML that was changed on its way (0170). A block
   * another framework drew has no numbers, and everything is the page's.
   */
  protected pagesOwn(nodes: readonly ChildNode[]): ChildNode[] {
    return this.hasAttribute('data-ir-made') ? nodes.filter(node => node instanceof Element && node.hasAttribute('data-ir-made')) : [...nodes];
  }

  /** Under a block that holds all, a control that its own block has off stays as that block has it. */
  #offAlone(control: Element): boolean {
    if (!this.holdsAll) return false;
    const off = control.closest('[disabled="true"]');
    return off !== null && off !== this && this.contains(off);
  }

  #tap = '';

  /** Whether something is, or is in, what the page placed in a slot of this block: that is its own block, with its own settings. */
  #placed(node: EventTarget | null): boolean {
    if (this.holdsAll) return false;
    const slot = node instanceof Element ? node.closest('[data-ir-slot]') : null;
    return slot !== null && slot !== this && this.contains(slot);
  }

  /**
   * After each draw, a block that declares `disabled`, `density` or `tap` is dressed for them.
   *
   * A disabled control is not the browser's `disabled`, which cannot be focused and so cannot say why. It has `aria-disabled`,
   * stays in the Tab order, ignores presses and typing, and stops only the keys that would act on it (issue 359), and shows its `reason` beside it, or on request (0103, 0120), and ties the reason to the control, so
   * a screen reader says it with the control (WCAG 2.2). Its colours are the brand's disabled colour, in `styles.css`.
   * A density step sets the least height of the control the block drew.
   * A tap step sets the least size of what a person presses in this one use: its class on the block sets `--tap-min` for
   * everything inside it, from the brand's setting for that step. With no step the block reads the brand's `--tap-min`.
   */
  #settle(ask = true): void {
    const own = watchedOf(this.constructor as unknown as BlockClass);
    if (own.tap) {
      const step = this.scaleStep('tap', '');
      const wanted = step === '' ? '' : `ir-tap-${step}`;
      if (this.#tap !== wanted) {
        if (this.#tap !== '') this.classList.remove(this.#tap);
        this.#tap = wanted;
      }
      if (wanted !== '' && !this.classList.contains(wanted)) this.classList.add(wanted);
    }
    // Most blocks in a long list declare neither, and are not searched for controls (issue 362).
    if (!own.density && !own.disabled) return;
    const step = own.density ? this.scaleStep('density', '') : '';
    const off = own.disabled && this.flag('disabled');
    // Nor is one that has no step and is not disabled, and never was: there is nothing to put on it or take off.
    this.#dressed ||= step !== '' || off;
    if (!this.#dressed) return;
    const controls = [...this.querySelectorAll<HTMLElement>('button, input, select, textarea, summary, :scope > a')].filter(control => !this.#placed(control) && !this.#offAlone(control));
    if (own.density) {
      for (const control of controls) {
        for (const name of [...control.classList].filter(one => one.startsWith('ir-density-'))) control.classList.remove(name);
        if (step !== '') control.classList.add(`ir-density-${step}`);
      }
    }
    // Every button of a table has a density and none of them is disabled: with nothing to take off either, that is all.
    if (!own.disabled || (!off && !this.#guarded && this.querySelector('[data-ir-disabled], :scope > [data-ir-reason]') === null)) return;
    // Listened for from the first time it is disabled: a long table has hundreds of buttons that never are.
    if (off && !this.#guarded) {
      this.#guarded = true;
      // Captured on the block, so a press or a key is stopped before it reaches the control or anything listening to it.
      for (const type of ['click', 'keydown', 'mousedown', 'beforeinput', 'paste', 'drop']) {
        this.addEventListener(type, event => {
          if (!this.flag('disabled') || this.#placed(event.target)) return;
          if (type === 'keydown') {
            const { key, target } = event as KeyboardEvent;
            if (['Tab', 'Shift', 'Escape'].includes(key)) return;
            // A button or a tick box does nothing with a key but Enter and Space, so every other key goes on to the list
            // round it, which moves focus on (issue 359). A radio's arrows would pick another one, so that alone is held back.
            const radio = target instanceof HTMLInputElement && target.type === 'radio';
            // An option of a list is its own control, and the list round it moves on from it the same way.
            if (key !== 'Enter' && key !== ' ' && (radio || target === this || target instanceof HTMLButtonElement || target instanceof HTMLAnchorElement || (target instanceof HTMLInputElement && target.type === 'checkbox'))) {
              if (radio && key.startsWith('Arrow')) {
                event.preventDefault();
                this.arrowFrom(key);
              }
              return;
            }
          }
          event.preventDefault();
          event.stopImmediatePropagation();
        }, true);
      }
    }
    const reason = this.getAttribute('reason') ?? '';
    // One a server drew is not kept: it may say or hide more than this block writes.
    for (const one of this.querySelectorAll(':scope > [data-ir-reason]')) if (one !== this.#note) one.remove();
    let note = this.#note?.parentElement === this ? this.#note : null;
    if (off && reason !== '') {
      this.#reasonId = this.#reasonId === '' ? nextId('ir-reason') : this.#reasonId;
      this.#note = note ??= document.createElement('span');
      note.dataset['irReason'] = '';
      note.id = this.#reasonId;
      // A brand can change where the reason shows while the page is open.
      watchBrand(this, block => (block as IrBlock)[REDRAW]());
      // Put where the brand last said, and moved if it says otherwise now. Off the page there is no brand to ask.
      if (ask && this.isConnected) this.#askReason();
      // A field that drew its parts again made a new note, and the box was on the old one.
      if (this.#tip !== undefined && this.#tip.note !== note) this.#tip = this.#tip.stop();
      if (this.reasonOnRequest) this.#tip ??= new ReasonTip(this, note, () => this.#pressed());
      else {
        this.#tip = this.#tip?.stop();
        note.className = `ir:block ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted ${this.reasonClasses}`.trimEnd();
      }
      // Only what changed is touched, so a redraw takes nothing out and puts nothing back (issue 184).
      if (note.textContent !== reason) note.textContent = reason;
      if (this.lastElementChild !== note) {
        this.#tip?.close();
        this.append(note);
      }
    } else {
      this.#tip = this.#tip?.stop();
      note?.remove();
    }
    for (const control of controls) {
      const described = (control.getAttribute('aria-describedby') ?? '').split(' ').filter(one => one !== '' && one !== this.#reasonId);
      if (off && reason !== '') described.push(this.#reasonId);
      if (described.length > 0) control.setAttribute('aria-describedby', described.join(' '));
      else control.removeAttribute('aria-describedby');
      control.toggleAttribute('data-ir-disabled', off);
      if (off) control.setAttribute('aria-disabled', 'true');
      // A control held while its action runs (`hold.ts`) marks itself busy, and a redraw leaves what it says alone.
      else if (control.hasAttribute('aria-disabled') && !control.hasAttribute('aria-busy')) control.removeAttribute('aria-disabled');
      // A text box that cannot be typed in still takes focus and is read out. The browser's `readonly` does that.
      if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) {
        if (off && !control.readOnly) {
          control.readOnly = true;
          control.dataset['irReadonly'] = '';
        } else if (!off && control.dataset['irReadonly'] !== undefined) {
          control.readOnly = false;
          delete control.dataset['irReadonly'];
        }
      }
    }
  }

  /**
   * The class for the emphasis of a button, a step of the emphasis scale. The text step loses its shadow and edge. The quiet
   * step loses its shadow and keeps only the brand's quiet edge, which is none unless the brand sets one.
   */
  protected emphasisClass(): string {
    const step = this.scaleStep('emphasis', '');
    // `ownlook`: the brand's own button colours, whatever ground it stands on (0270). The brand stylesheet says them.
    const own = this.flag('ownlook') ? 'ir-own-look' : '';
    return step === '' ? own : `ir-emphasis-${step}${step === 'text' ? ' ir-quiet' : step === 'quiet' ? ' ir-quiet-edge' : step === 'secondary' ? ' ir-secondary-edge' : ''} ${own}`.trimEnd();
  }

  /**
   * The class for `case`: how the letters are drawn (`none`, `upper`, `lower` or `title`). A fixed list, not a look. With no
   * case set it adds nothing, so the block keeps the brand's own case. The words stay as written for a screen reader.
   */
  protected letterCase(): string {
    const step = this.choice('case', ['none', 'upper', 'lower', 'title', ''] as const, '');
    return step === '' ? '' : `ir-case-${step}`;
  }

  /** Moves `id` and every `aria-*` attribute from the block to the element it drew, when it drew one. */
  #hand(): void {
    const target = this.#target;
    if (!this.handsOn || target === undefined || target.parentNode === null) return;
    for (const name of this.getAttributeNames()) {
      if (name !== 'id' && !name.startsWith('aria-')) continue;
      const value = this.getAttribute(name);
      if (value === null) continue;
      target.setAttribute(name, value);
      this.removeAttribute(name);
    }
  }

  /** Draws the block from its current attributes. Called on connect and on every change. */
  protected abstract update(): void;

  /** Reads an attribute that must be one of a few values. Anything else gives the fallback. */
  protected choice<T extends string>(name: string, allowed: readonly T[], fallback: T): T {
    const value = this.getAttribute(name);
    return allowed.find(option => option === value) ?? fallback;
  }

  /**
   * Reads a step of a brand scale, such as `4` of `space` or `lede` of `size`. A block never lists the steps: a customer may
   * add one, and the brand stylesheet has a class for each. Only a plain step name passes, so nothing typed in gets through.
   */
  protected scaleStep(name: string, fallback: string): string {
    const value = this.getAttribute(name);
    return value !== null && STEP_NAME.test(value) ? value : fallback;
  }

  /**
   * The classes for the look settings a block declares: `size`, `weight`, `face` and `tone`, each a step of a brand scale.
   * A setting left out adds nothing, so the block keeps its own look.
   */
  protected looks(names: readonly string[] = ['size', 'weight', 'face', 'tone']): string {
    return this.space(names);
  }

  /**
   * What happens to the words: `align`, `clamp` in lines (or `truncate`, which is one line) and `numbers`. These are fixed
   * lists, not looks, so they take no scale. A setting a block does not declare is never set, so it adds nothing.
   */
  protected behave(defaults: { numbers?: 'tabular' | 'proportional' } = {}): string {
    // One place, or one per screen (0102). Start is said outright when a later size differs, so it does not take a parent's.
    const align = placeByScreen(this, 'align', ['start', 'center', 'end'] as const, { text: { start: 'start', center: 'center', end: 'end' } });
    const placed = align.first === 'center' ? 'ir:text-center' : align.first === 'end' ? 'ir:text-end' : align.stepped ? 'ir:text-start' : '';
    const lines = this.flag('truncate') ? '1' : this.choice('clamp', ['1', '2', '3', '4', '5', '6'] as const, '1');
    const clamped = this.flag('truncate') || this.hasAttribute('clamp');
    const numbers = this.choice('numbers', ['tabular', 'proportional'] as const, defaults.numbers ?? 'proportional');
    return [placed, align.classes, clamped ? CLAMPS[lines] : '', numbers === 'tabular' ? 'ir:tabular-nums' : defaults.numbers === undefined ? '' : 'ir:proportional-nums'].filter(text => text !== '').join(' ');
  }

  /**
   * The classes for the space settings a block declares, such as `gap` or `paddinginline`. A setting left out adds nothing,
   * so the block keeps its own default. Each class reads the brand's step (`ir-padding-4` reads `--space-4`).
   */
  protected space(names: readonly string[]): string {
    return names
      .map(name => {
        // Left out, as most are: read once, not once as a step and once as steps per screen (issue 362).
        if (!this.hasAttribute(name)) return '';
        const step = this.scaleStep(name, '');
        return step === '' ? this.perScreen(name) : `ir-${name}-${step}`;
      })
      .filter(text => text !== '')
      .join(' ');
  }

  /**
   * The classes for a step given per screen, such as `"5 lg:6"`: step 5, then step 6 from Tailwind's lg screen up (0040). A step may be one between, such as `2-5`.
   * The brand stylesheet has a class for each step at each screen size. Anything that is not steps and screen sizes adds nothing.
   */
  protected perScreen(name: string): string {
    const written = this.getAttribute(name);
    // Nearly every setting of nearly every block is left out or one step, and neither is per screen: there is nothing to split
    // or to match. A block asks for many settings and a long table has thousands of blocks (issue 362).
    if (written === null || !/\s/.test(written)) return '';
    const parts = written.trim().split(/\s+/);
    const [first = '', ...rest] = parts;
    const plain = STEP_NAME;
    if (rest.length === 0 || !plain.test(first)) return '';
    const sized = rest.map(part => /^(sm|md|lg|xl|2xl):(.+)$/.exec(part));
    if (sized.some(match => match === null || !plain.test(match[2] ?? ''))) return '';
    return [`ir-${name}-${first}`, ...sized.map(match => `ir:${match?.[1] ?? ''}:ir-${name}-${match?.[2] ?? ''}`)].join(' ');
  }

  /** Reads a yes or no attribute. Only the text `true` means yes. */
  protected flag(name: string): boolean {
    return this.getAttribute(name) === 'true';
  }

  /** Reads an attribute that must be a number. Anything else gives `undefined`. */
  protected count(name: string): number | undefined {
    const raw = this.getAttribute(name);
    if (raw === null || raw.trim() === '') return undefined;
    const value = Number(raw);
    return Number.isFinite(value) ? value : undefined;
  }

  /** The language of the page around the block, such as `en`: which words and pictures are its own. To write a value, use `locale()`. */
  protected language(): string {
    this.#language = this.#languageHere();
    return this.#language;
  }

  /** The language of the page around the block with the page's region, such as `en-NZ`, for the browser's own `Intl` formatting. */
  protected locale(): string {
    this.#locale = this.#localeHere();
    return this.#locale;
  }

  /** Sets an attribute when there is a value for it, and takes it away when there is not. */
  protected pass(target: Element, name: string, value: string | number | null | undefined): void {
    if (value === null || value === undefined || value === '') target.removeAttribute(name);
    // Not written again when it is the same: Chromium draws a date field anew when its `min` is set, and loses the parts typed so far.
    else if (target.getAttribute(name) !== String(value)) target.setAttribute(name, String(value));
  }

  /**
   * Makes sure everything the page put inside the block sits in one real element of the given tag, and returns it.
   * This is how a block with a slot is built on a native element such as `form` or `fieldset`.
   */
  protected wrap<K extends keyof HTMLElementTagNameMap>(tag: K): HTMLElementTagNameMap[K] {
    const old = [...this.children].find((child): child is HTMLElement => child instanceof HTMLElement && child.dataset.irWrap !== undefined);
    if (old !== undefined && old.localName === tag) {
      this.#target = old;
      this.guardChildren(() => []);
      return old as HTMLElementTagNameMap[K];
    }
    const made = document.createElement(tag);
    made.dataset.irWrap = '';
    if (old === undefined) {
      made.append(...this.childNodes);
      this.append(made);
    } else {
      made.append(...old.childNodes);
      old.replaceWith(made);
    }
    this.#target = made;
    this.guardChildren(() => []);
    return made;
  }

  /**
   * One of this block's own elements: the one a server drew, when it is of the tag asked for, with nothing left on it, since all it
   * says is written again; else a new one. So waking over a server's page puts no node in and takes none out (issue 184), and
   * nothing changed on its way stays (0170).
   */
  protected claim<K extends keyof HTMLElementTagNameMap>(drawn: Element | null | undefined, tag: K): HTMLElementTagNameMap[K] {
    if (drawn?.localName !== tag) return document.createElement(tag);
    for (const name of drawn.getAttributeNames()) drawn.removeAttribute(name);
    return drawn as HTMLElementTagNameMap[K];
  }

  /** Takes out of `holder` all but these, and of the block itself its own words for why it is off, which the base looks after. */
  protected keepOnly(holder: Element, ...mine: readonly (Node | undefined)[]): void {
    for (const node of [...holder.childNodes]) {
      if (!mine.includes(node) && !(holder === this && node === this.#note)) node.remove();
    }
  }

  /**
   * Puts `nodes` in `container` in place of what it holds, unless it already holds the same: the same nodes, each equal to the
   * one drawn now. So a block drawn again with nothing changed, or waking over HTML a server drew, takes nothing out (issue 184).
   * Only for nodes the block does not keep a hold of: when it keeps the same, the nodes drawn now are not put on the page.
   */
  protected fillWith(container: ParentNode, nodes: readonly Node[]): void {
    const now = container.childNodes;
    if (now.length === nodes.length && nodes.every((node, index) => now[index]?.isEqualNode(node) === true)) return;
    container.replaceChildren(...nodes);
  }

  /**
   * Sets an element's words, unless it already holds just those words. So a block drawn again with nothing changed, or waking
   * over HTML a server drew, takes no text out and puts none back (issue 184).
   */
  protected setText(element: Node, text: string): void {
    const first = element.firstChild;
    // Nearly always one run of words, and asked of every cell of a table: nothing is made to compare it.
    if (first !== null && first.nodeType === 3 && first.nextSibling === null && (first as Text).data === text) return;
    // The mark of a required field stands beside the words (`markRequired`), and stays while they are the same.
    if (element.textContent === text && [...element.childNodes].every(node => node.nodeType === 3 || (node as Element).hasAttribute('data-ir-required'))) return;
    element.textContent = text;
  }

  /** The classes the block has on its own tag by its own doing, in the order it put them there. */
  [PAINTED](): readonly string[] {
    const own = this.#tap === '' ? this.#painted : [...this.#painted, this.#tap];
    return this.#stepped.size === 0 ? own : [...own, ...[...this.#stepped.values()].flat()];
  }

  /** The classes of steps on the block's own tag that `paint` does not write, by what they size. */
  readonly #stepped = new Map<string, readonly string[]>();

  /**
   * The step classes of one thing, such as the block's box, on its own tag. Said here, not written to `classList`, so that a
   * page a server drew keeps them as it wakes: what no atom says it wrote is taken off.
   */
  holdClasses(of: string, classes: string): void {
    const next = classes.split(' ').filter(name => name !== '');
    const gone = (this.#stepped.get(of) ?? []).filter(name => !next.includes(name));
    if (next.length > 0) this.#stepped.set(of, next);
    else this.#stepped.delete(of);
    if (gone.length > 0) this.classList.remove(...gone);
    if (next.some(name => !this.classList.contains(name))) this.classList.add(...next);
  }

  /** Sets the block's own utility classes, leaving any class the page author added. */
  protected paint(classes: string): void {
    const next = classes.split(' ').filter(name => name !== '');
    const gone = this.#painted.filter(name => !next.includes(name));
    this.#painted = next;
    // Only what changed is written. A class taken off and put back has the browser style everything inside the block anew.
    if (gone.length > 0) this.classList.remove(...gone);
    if (next.some(name => !this.classList.contains(name))) this.classList.add(...next);
  }

  /**
   * Makes sure the block holds exactly one child of the given tag, and returns it. The element is made once and kept: if
   * something took it out (the block emptied itself while words were missing, or a framework cleared it), the same element
   * goes back, so a behaviour that writes to it never writes to one that has gone (0053).
   */
  protected inner<K extends keyof HTMLElementTagNameMap>(tag: K): HTMLElementTagNameMap[K] {
    const current = this.firstElementChild;
    if (current !== null && current.localName === tag && this.childElementCount === 1) {
      this.#target = current;
      this.#made = current;
      return current as HTMLElementTagNameMap[K];
    }
    const made = this.#made?.localName === tag ? this.#made : document.createElement(tag);
    this.replaceChildren(made);
    this.#target = made;
    this.#made = made;
    return made as HTMLElementTagNameMap[K];
  }

  /** The one element `inner` made, kept for the life of the block. */
  #made: Element | undefined;

  /** Raises one of the block's declared events as a DOM event that bubbles. */
  protected raise(name: string, detail: Readonly<Record<string, unknown>>): void {
    this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));
  }

  /**
   * Raises an event like `raise`, and hands back a promise for the whole run of the action the page tied to it,
   * including any call to the backend. It settles when the run ends, whether it worked or failed.
   * It is `undefined` when the page tied the event to no action, so there is nothing to wait for.
   */
  protected raiseAndWait(name: string, detail: Readonly<Record<string, unknown>>): Promise<void> | undefined {
    const event = new CustomEvent(name, { bubbles: true, composed: true, detail });
    openRuns(event);
    this.dispatchEvent(event);
    return whenSettled(event)?.then(() => undefined);
  }
}

/** The constructor shape `reflect` needs: a class with a list of watched attributes. */
interface BlockClass {
  readonly observedAttributes: readonly string[];
  readonly prototype: HTMLElement;
}

/**
 * Gives a block one property per watched attribute, so `el.label = x` and `label="x"` are the same thing. A list or an
 * object is kept as it is, since an attribute would turn it into text, and the block is drawn again. A property the
 * block's class defines itself is kept: a text field's `value` is what is typed now, and its `value` setting is where it starts.
 */
export function reflect(block: BlockClass): void {
  for (const name of block.observedAttributes) {
    if (Object.hasOwn(block.prototype, name)) continue;
    Object.defineProperty(block.prototype, name, {
      configurable: true,
      enumerable: true,
      get(this: HTMLElement): unknown {
        const held = handed.get(this);
        return held?.has(name) === true ? held.get(name) : (this.getAttribute(name) ?? '');
      },
      set(this: HTMLElement, value: unknown): void {
        const redraw = (): void => (this as Partial<IrBlock>)[REDRAW]?.();
        if (typeof value === 'object' && value !== null) {
          const held = handed.get(this) ?? new Map<string, unknown>();
          handed.set(this, held.set(name, value));
          // Taking an attribute off draws the block, so it is drawn once either way.
          if (this.hasAttribute(name)) this.removeAttribute(name);
          else redraw();
          return;
        }
        const had = handed.get(this)?.delete(name) === true;
        if (value !== null && value !== undefined) this.setAttribute(name, String(value));
        else if (this.hasAttribute(name)) this.removeAttribute(name);
        else if (had) redraw();
      },
    });
  }
}
