import { IrBlock, reflect } from './base.ts';
import { describeBy, descriptionOf, spokenName } from './described.ts';
import { Hold } from './hold.ts';
import { drawIcon, stepIcon } from './icons.ts';
import { ownToneClass } from './panel.ts';

/**
 * `ir-toggle-button`: a button that stays pressed or not pressed. Props: `pressed`, `mark`, `density`, `disabled`, `wash`, `outline`, `iconalone`, `icon`, `iconsize`, `icontone`, `pressedtone`, `pressedwash`, `chosentone`. Text slots: `label`, `reason`. Slot: `content` (its children). Children: `stable`.
 * Event: `change` with `{ value }`, which is true when it is now pressed.
 *
 * It draws a real `<button>` with `aria-pressed`, so a screen reader says which state it is in.
 * While the action a press started is still running, further presses are ignored, and after the brand's short wait it says
 * `aria-busy` and `aria-disabled`, as a button does, with no spinner.
 * With `iconalone` at the compact density, or with a `tap` step, it is a square of that height with no room round the icon.
 * Pressed is shown by a tick as well as by colour, and always by a heavier edge. With `mark` none the tick is left out.
 * With `icon` and `mark` filled, the pressed state is the symbol's filled form, such as a filled star, and there is no tick.
 * Then `wash` and an `outline` of none hold pressed or not. `pressedwash` gives the pressed state a fill of its own in place
 * of the brand's chosen one. `icontone` colours the symbol while not pressed, `pressedtone` while pressed.
 */
export class IrToggleButton extends IrBlock {
  static readonly observedAttributes = ['label', 'spokenlabel', 'description', 'pressed', 'mark', 'density', 'disabled', 'reason', 'tap', 'controlsize', 'wash', 'outline', 'iconalone', 'icon', 'iconsize', 'icontone', 'pressedtone', 'pressedwash', 'chosentone', 'round', 'paddinginline', 'paddingblock', 'withform', 'restwash', 'pressededge', 'weight'] as const;

  declare label: string;
  declare pressed: string;
  declare mark: string;
  declare density: string;
  declare disabled: string;
  declare reason: string;
  declare icon: string;

  #button: HTMLButtonElement | undefined;
  // While the action a press started is running, further presses are ignored, as on a button. No spinner: the state shows the press.
  readonly #hold = new Hold(this, () => ({ button: this.#button, hide: [], spinner: false }));

  /** The setting that says whether it is on, and the way the page drawer shows it again after a save that did not work (0093). */
  readonly turns = 'pressed';

  putBack(on: unknown): void {
    this.setAttribute('pressed', String(String(on) === 'true'));
  }

  #form: HTMLFormElement | null = null;
  #first: boolean | undefined;
  readonly #back = (): void => {
    const start = String(this.#first);
    if (this.getAttribute('pressed') === start) return;
    this.setAttribute('pressed', start);
    this.raise('change', { value: start === 'true' });
  };

  /** With `withform`, it goes back to how it started when the form round it is sent or reset, as a shown password hides again. */
  #followForm(): void {
    const form = this.flag('withform') ? (this.#button?.form ?? null) : null;
    if (form === this.#form) return;
    for (const name of ['submit', 'reset']) {
      this.#form?.removeEventListener(name, this.#back);
      form?.addEventListener(name, this.#back);
    }
    this.#form = form;
    this.#first ??= this.flag('pressed');
  }

  /** Holds the button while another button of its group works (0093). Hands back the way to let go. */
  holdShared(): () => void {
    return this.#hold.share();
  }

  /** What the page put inside the block, taken once: more blocks shown after the words. */
  #extras: ChildNode[] | undefined;

  /** What the page put inside the block. A block drawn on a server already holds its button: what is after its words there is the page's. */
  #given(): ChildNode[] {
    const drawn = this.querySelector(':scope > button');
    if (drawn === null) return [...this.childNodes];
    const at = [...drawn.childNodes].findIndex(node => node instanceof Element && node.localName === 'span' && node.getAttribute('data-ir-icon') === null);
    return at < 0 ? [] : this.pagesOwn([...drawn.childNodes].slice(at + 1));
  }

  /** Drawn as its icon alone it has no room for a line of words, so a disabled one says why on request (0103). */
  protected override get reasonOnRequest(): boolean {
    return super.reasonOnRequest || (this.flag('iconalone') && ((this.getAttribute('icon') ?? '') !== '' || (this.#extras?.length ?? 0) > 0));
  }

  protected override update(): void {
    this.paint('ir:inline-block');
    this.#extras ??= this.#given();
    // The button is made once, with its listener, and kept: a redraw puts the same one back (0053).
    if (this.#button !== undefined && this.#button.parentElement !== this) this.inner('button');
    if (this.#button === undefined) {
      const button = this.inner('button');
      button.type = 'button';
      button.addEventListener('click', event => {
        if (this.#hold.active) {
          event.preventDefault();
          return;
        }
        const next = !this.flag('pressed');
        this.setAttribute('pressed', String(next));
        const run = this.raiseAndWait('change', { value: next });
        if (run !== undefined) this.#hold.start(run);
      });
      this.#button = button;
      this.guardChildren(() => [this.#button]);
    }
    const pressed = this.flag('pressed');
    this.#button.setAttribute('aria-pressed', String(pressed));
    // At the compact density the room round the words is the brand's own for a compact toggle button (issue 356).
    const compact = this.scaleStep('density', '') === 'compact';
    // An icon alone at a small size is square, with no room round the icon: the height in force is its width too (issue 368).
    // The compact height and the tap steps are held to 24px by the check, so it is never smaller than that (WCAG 2.5.8).
    const icon = this.getAttribute('icon') ?? '';
    const alone = this.flag('iconalone') && (icon !== '' || this.#extras.length > 0);
    const small = alone && compact ? 'ir:p-0 ir:min-w-(--control-height-compact)' : alone && this.scaleStep('tap', '') !== '' ? 'ir:p-0 ir:min-w-ir-tap' : undefined;
    const room = small ?? (compact ? 'ir:px-(--toggle-padding-inline-compact) ir:py-(--toggle-padding-block-compact)' : this.scaleStep('controlsize', '') === '' ? 'ir:px-ir-4 ir:py-ir-2' : 'ir:px-ir-button-x ir:py-ir-1');
    this.#button.className =
      'ir:ir-focus ir:ir-frame-tier ir:ir-type-button ir:inline-flex ir:min-h-ir-tap ir:cursor-pointer ir:items-center ir:justify-center ir:gap-ir-2 ir:rounded-[var(--radius-button,var(--radius-control))] ir:bg-(--toggle-surface,var(--color-surface)) ir:text-center ir:text-ir-size-button ir:text-ir-ink ir:aria-pressed:ir-frame-pick ir:aria-pressed:bg-ir-chosen-surface ir:aria-pressed:ir-chosen-words ir:aria-pressed:ir-chosen-weight';
    this.#button.classList.add(...room.split(' '), ...this.space(['paddinginline', 'paddingblock']).split(' ').filter(name => name !== ''));
    this.#followForm();
    // A wash or an outline step, such as a variant gives, takes the place of the plain edge and surface. Its classes are outside the layers and so win.
    // With mark filled the symbol's shape says pressed, so they take the place of the chosen edge and fill too. With a tick they
    // do not, so a look with no fill at rest keeps its pressed fill; pressedwash says another one.
    const shape = this.choice('mark', ['tick', 'none', 'filled'] as const, 'tick');
    const own = pressed ? this.scaleStep('pressedwash', '') : '';
    // `restwash` tints the button only while it is not pressed, so the pressed one keeps its own fill.
    const rest = pressed ? '' : this.scaleStep('restwash', '');
    const wash = own !== '' ? own : rest !== '' ? rest : this.scaleStep('wash', '');
    if (own !== '' || (shape === 'filled' && wash !== '')) this.#button.classList.remove('ir:aria-pressed:bg-ir-chosen-surface', 'ir:aria-pressed:ir-chosen-words');
    if (shape === 'filled' && this.scaleStep('outline', '') === 'none') this.#button.classList.remove('ir:aria-pressed:ir-frame-pick');
    // With no mark under a wash, the heavier pressed edge is what says pressed, so an outline step stays off the pressed one.
    const bare = pressed && shape === 'none' && this.scaleStep('wash', '') !== '';
    // A pale edge while pressed, in the step the page names, in place of the heavy one. The tick or the filled symbol says pressed.
    const edge = pressed && shape !== 'none' ? this.scaleStep('pressededge', '') : '';
    if (edge !== '') this.#button.classList.remove('ir:aria-pressed:ir-frame-pick');
    const outline = bare ? this.looks(['controlsize', 'round']) : edge !== '' ? `ir-outline-${edge} ${this.looks(['controlsize', 'round'])}` : this.looks(['outline', 'controlsize', 'round']);
    // `weight` is the words' weight while not pressed. A pressed one keeps the brand's chosen weight, so weight still tells them apart.
    const heavy = pressed ? '' : this.looks(['weight']);
    this.#button.classList.add(...`${wash === '' ? '' : `ir-wash-${wash} ${ownToneClass(wash)}`} ${outline} ${heavy}`.split(' ').filter(name => name !== ''));
    // `chosentone` fills the pressed button in a tone, with the surface colour for what is on it, as a chosen segment does.
    const chosen = pressed ? this.scaleStep('chosentone', '') : '';
    if (chosen !== '') this.#button.classList.add(`ir-ticktone-${chosen}`, 'ir:ir-chosen-toned');
    const words = document.createElement('span');
    words.textContent = this.getAttribute('label') ?? '';
    // With iconalone and something after the words, only that shows. The words stay as the name a screen reader says.
    if (alone) words.className = 'ir:sr-only';
    // With mark filled, the pressed state is the symbol's filled form from the brand's set, in place of the tick: a change of
    // shape, never of colour alone.
    const swapped = pressed && shape === 'filled' && icon !== '';
    const mark = pressed && shape === 'tick' ? [drawIcon('check')] : [];
    const symbol = icon === '' ? [] : [drawIcon(swapped ? `${icon}-filled` : icon)];
    // The symbol's own tone, or, with the fill taken away by a clear wash, the brand's colour for a chosen mark, both held to
    // 3 to 1. With a fill it keeps the colour of the words, which are held readable on that fill. A disabled one keeps it too.
    const tone = this.flag('disabled') ? '' : this.scaleStep(pressed ? 'pressedtone' : 'icontone', '');
    if (symbol[0] !== undefined) stepIcon(symbol[0], this.scaleStep('iconsize', ''), tone);
    if (mark[0] !== undefined && tone !== '') stepIcon(mark[0], '', tone);
    if (swapped && wash === 'clear' && tone === '' && !this.flag('disabled')) symbol[0]?.classList.add('ir:text-[color:var(--chosen-line,var(--pick-line))]');
    // A second line stands under the words. It describes the button and is no part of its name.
    const second = alone ? undefined : descriptionOf(this);
    let column: HTMLElement = words;
    if (second !== undefined) {
      column = document.createElement('span');
      column.className = 'ir:flex ir:flex-col';
      column.append(words, second);
    }
    this.#button.replaceChildren(...mark, ...symbol, column, ...this.#extras);
    describeBy(this.#button, second);
    const label = this.getAttribute('label') ?? '';
    const spoken = spokenName(this, label);
    if (second === undefined && spoken === label) this.#button.removeAttribute('aria-label');
    else this.#button.setAttribute('aria-label', spoken);
    this.#hold.paint();
  }
}

reflect(IrToggleButton);
