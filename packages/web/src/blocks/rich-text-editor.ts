import { nextId } from './ids.ts';
import { IrBlock, reflect } from './base.ts';
import { followBrand, holdOtherBrands } from './pictures.ts';
import { drawBlocks } from './rich-editor-draw.ts';
import { toBlocks, toValue, type Block } from './rich-model.ts';
import type { Command, Editing } from './rich-editing.ts';

/** Said on the editor's own element when the selection moves or what it holds changes, for a button that formats it. */
export const SELECTION_EVENT = 'ir-selection';

/**
 * `ir-rich-text-editor`: formatted text a person types. Props: `value` (the same structured value `rich-text` draws, never
 * markup), `size`, `readonly`, `disabled` with `reason`, `required`, `boxheight` and `labelunseen`. Text slots:
 * `label`, `placeholder` and `error`. Event: `change` with `{ value }`.
 *
 * Buttons format it through the behaviour `format-text`. The editing code is loaded the first time an editor is on a page;
 * until then the words are shown and cannot be typed in. Tab leaves the box, as it leaves any field.
 */
export class IrRichTextEditor extends IrBlock {
  static readonly observedAttributes = ['value', 'size', 'readonly', 'disabled', 'reason', 'required', 'boxheight', 'labelunseen', 'label', 'placeholder', 'invalid'] as const;

  #value: unknown;
  #blocks: Block[] | undefined;
  /** The value the blocks came from or last gave, so a page handing it back draws nothing. */
  #held = '';
  #label: HTMLElement | undefined;
  #surface: HTMLElement | undefined;
  #error: HTMLElement | undefined;
  #editing: Editing | undefined;
  #loading = false;

  get value(): unknown {
    if (this.#value !== undefined) return this.#value;
    try {
      return JSON.parse(this.getAttribute('value') ?? 'null') as unknown;
    } catch {
      return undefined;
    }
  }

  set value(next: unknown) {
    this.#value = next;
    this.redraw();
  }

  /** Does what a button asks. Nothing until the editing code has loaded. */
  format(command: Command, address?: string): void {
    this.#editing?.run(command, address);
  }

  /** The commands that are on where the selection is. */
  formats(): Command[] {
    return this.#editing?.active() ?? [];
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // A page draws the block before it is on the page, and does not draw it again as it goes on (issue 184).
    this.#load();
  }

  disconnectedCallback(): void {
    this.#editing?.detach();
    this.#editing = undefined;
    followBrand(this, undefined);
  }

  #editable(): boolean {
    return !this.flag('readonly') && !this.flag('disabled');
  }

  protected override update(): void {
    this.paint('ir:flex ir:min-w-0 ir:flex-col ir:gap-ir-2');
    if (this.#surface === undefined || this.#surface.parentElement !== this) {
      const drawn = [...this.querySelectorAll<HTMLElement>(':scope > div:not([data-ir-reason])')];
      // The value is a list, so what a server drew of it is left until it is handed over here.
      if (!this.value && (drawn[1]?.textContent ?? '') !== '' && this.leftToDrawer()) return;
      // A server's own three are taken over, and what they hold is drawn again below.
      const label = this.claim(drawn[0], 'div');
      label.id = nextId('ir-editor-label');
      const surface = this.claim(drawn[1], 'div');
      surface.id = nextId('ir-editor');
      const error = this.claim(drawn[2], 'div');
      error.id = nextId('ir-editor-error');
      label.addEventListener('click', () => surface.focus());
      // What a server drew is drawn again from the value, so nothing changed on its way is taken for the person's words.
      this.keepOnly(this, label, surface, error);
      if (this.firstChild !== label || label.nextSibling !== surface || surface.nextSibling !== error) this.prepend(label, surface, error);
      this.#label = label;
      this.#surface = surface;
      this.#error = error;
      this.#held = '';
      this.#blocks = undefined;
      this.#editing?.detach();
      this.#editing = undefined;
    }
    const surface = this.#surface;
    const label = this.#label as HTMLElement;
    const error = this.#error as HTMLElement;
    label.className = this.flag('labelunseen') ? 'ir:sr-only' : 'ir:font-ir-body ir:text-ir-size-small ir:font-medium ir:text-ir-ink';
    this.setText(label, this.getAttribute('label') ?? '');

    const off = this.flag('disabled');
    const words = this.getAttribute('invalid') ?? '';
    const invalid = words !== '';
    const size = this.looks(['size']);
    const tall = this.space(['boxheight']);
    surface.setAttribute('role', 'textbox');
    surface.setAttribute('aria-multiline', 'true');
    surface.setAttribute('aria-labelledby', label.id);
    surface.tabIndex = 0;
    // Written once it can be edited: a server's HTML holds none.
    if (this.#editing !== undefined) surface.contentEditable = String(this.#editable());
    for (const [name, on] of [['aria-readonly', this.flag('readonly')], ['aria-disabled', off], ['aria-required', this.flag('required')], ['aria-invalid', invalid]] as const) {
      if (on) surface.setAttribute(name, 'true');
      else surface.removeAttribute(name);
    }
    this.pass(surface, 'aria-placeholder', this.getAttribute('placeholder'));
    this.pass(surface, 'data-ir-placeholder', this.getAttribute('placeholder'));
    surface.className = `ir:ir-focus ir:ir-rich-surface ir:flex ir:min-h-ir-area ir:min-w-0 ir:flex-col ir:gap-ir-3 ir:rounded-ir-control ir:bg-ir-surface ir:p-ir-3 ir:font-ir-body ir:text-start ir:wrap-anywhere ${size === '' ? 'ir:text-ir-size-body' : size} ${off ? 'ir:text-[color:var(--color-disabled)]' : 'ir:text-ir-ink'} ${tall === '' ? '' : `ir:overflow-y-auto ir:h-(--ir-box-height) ${tall}`} ${invalid ? 'ir:ir-rich-invalid' : ''}`;

    error.hidden = words === '';
    error.className = words === '' ? '' : 'ir:font-ir-body ir:text-ir-size-small ir:text-[color:var(--color-danger)]';
    this.setText(error, words);

    const value = this.value;
    const next = JSON.stringify(value ?? []);
    const fresh = this.#blocks === undefined || next !== this.#held;
    if (fresh) {
      this.#held = next;
      this.#blocks = toBlocks(value);
      drawBlocks(surface, this.#blocks, this.language());
      this.#editing?.reset();
    }
    followBrand(this, surface.querySelector('img') === null ? undefined : () => holdOtherBrands(surface, false));
    surface.toggleAttribute('data-ir-empty', (this.#held === '[]' || this.#held === 'null'));
    // The reason is the line the shared dressing adds after this draw.
    queueMicrotask(() => {
      const reason = this.querySelector(':scope > [data-ir-reason]')?.id;
      const described = [words === '' ? undefined : error.id, reason].filter(id => id !== undefined && id !== '').join(' ');
      if (described === '') surface.removeAttribute('aria-describedby');
      else surface.setAttribute('aria-describedby', described);
    });
    this.#load();
  }

  #load(): void {
    if (this.#editing !== undefined || this.#loading || !this.isConnected || typeof window === 'undefined') return;
    this.#loading = true;
    void import('./rich-editing.ts').then(({ startEditing }) => {
      this.#loading = false;
      const surface = this.#surface;
      if (surface === undefined || !this.isConnected || this.#editing !== undefined) return;
      this.#editing = startEditing({
        surface,
        blocks: () => this.#blocks ?? [],
        keep: blocks => {
          this.#blocks = blocks;
        },
        language: () => this.language(),
        changed: value => {
          this.#value = value;
          this.#held = JSON.stringify(value);
          surface.toggleAttribute('data-ir-empty', toValue(this.#blocks ?? []).length === 0);
          this.raiseAndWait('change', { value });
        },
        selected: () => this.dispatchEvent(new CustomEvent(SELECTION_EVENT)),
        editable: () => this.#editable(),
      });
      surface.contentEditable = String(this.#editable());
    });
  }
}

reflect(IrRichTextEditor);
