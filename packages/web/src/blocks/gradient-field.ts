import { readColour, writeColour } from '../colour.ts';
import { IrBlock, reflect } from './base.ts';
import { wireControl } from './field.ts';

interface Stop {
  /** How far along, from 0 to 100. */
  at: number;
  /** As six or eight hex digits. */
  colour: string;
  readonly key: string;
}

/** A gradient needs two colours. */
const LEAST = 2;
/** Each stop is a row drawn and found again on every paint, so their number is bounded. */
const MOST = 32;

/**
 * `ir-gradient-field`: the colour stops of a gradient, added, moved and removed (0214). Props: `field`, `name`, `value`, `colour`,
 * `disabled`, `reason`, `readonly`. Text slots: `label`, `stoplabel`, `addlabel`, `removelabel`. Events: `change` with
 * `{ value, stops }`, `pick` with `{ colour }`.
 *
 * Each stop is one of the browser's own sliders under a strip that shows the gradient, so arrows, Home, End and Page keys move it
 * and nothing needs a drag. The stop last focused or pressed is the one in hand; `colour` paints it, so a `colour-panel` beside
 * it picks its colour. Colours are read as numbers and never taken as written.
 */
export class IrGradientField extends IrBlock {
  static readonly observedAttributes = ['field', 'name', 'value', 'colour', 'disabled', 'reason', 'readonly', 'label', 'stoplabel', 'addlabel', 'removelabel'] as const;

  declare value: unknown;
  declare colour: string;

  #stops: Stop[] = [];
  #held = '';
  #made = 0;
  #given: string | undefined;
  #painted: string | null = null;
  #set: HTMLFieldSetElement | undefined;
  #legend: HTMLElement | undefined;
  #strip: HTMLElement | undefined;
  #rows: HTMLElement | undefined;
  #add: HTMLButtonElement | undefined;
  #sent: HTMLInputElement | undefined;

  #word(name: string): string {
    return this.getAttribute(name) ?? '';
  }

  #locked(): boolean {
    return this.flag('readonly') || this.flag('disabled');
  }

  #take(given: unknown): void {
    let list: unknown = given;
    if (typeof list === 'string') {
      try {
        list = list.trim() === '' ? [] : (JSON.parse(list) as unknown);
      } catch {
        console.warn('InRegisterAi: the value attribute of gradient-field is not JSON, so it is not used.');
        list = [];
      }
    }
    const read = (Array.isArray(list) ? list.slice(0, MOST) : []).flatMap(one => {
      const { at, colour } = (one ?? {}) as { at?: unknown; colour?: unknown };
      const found = typeof colour === 'string' ? readColour(colour) : undefined;
      return found === undefined ? [] : [{ at: Math.min(100, Math.max(0, Math.round(Number(at) || 0))), colour: writeColour(found, found.a < 1 ? 'hexa' : 'hex') }];
    });
    if (read.length < LEAST) read.splice(0, read.length, { at: 0, colour: '#000000' }, { at: 100, colour: '#ffffff' });
    this.#stops = read.map(one => ({ ...one, key: `${(this.#made += 1)}` }));
    this.#held = this.#stops[0]?.key ?? '';
  }

  #ordered(): Stop[] {
    return [...this.#stops].sort((one, two) => one.at - two.at);
  }

  #tell(): void {
    const stops = this.#ordered().map(({ at, colour }) => ({ at, colour }));
    this.raise('change', { value: stops.map(one => `${one.colour} ${one.at}`).join(', '), stops });
  }

  #hold(stop: Stop): void {
    if (this.#held === stop.key) return;
    this.#held = stop.key;
    this.#paint();
    this.raise('pick', { colour: stop.colour });
  }

  /** A new stop in the widest gap, in the colour half way along it. */
  #append(): void {
    if (this.#locked() || this.#stops.length >= MOST) return;
    const order = this.#ordered();
    let [low, high] = [order[0] as Stop, order[1] as Stop];
    for (let at = 1; at < order.length - 1; at += 1) if ((order[at + 1] as Stop).at - (order[at] as Stop).at > high.at - low.at) [low, high] = [order[at] as Stop, order[at + 1] as Stop];
    const [one, two] = [readColour(low.colour), readColour(high.colour)];
    const half = (from: string, to: string): string => Array.from({ length: 3 }, (_, part) => Math.round((parseInt(from.slice(1 + part * 2, 3 + part * 2), 16) + parseInt(to.slice(1 + part * 2, 3 + part * 2), 16)) / 2).toString(16).padStart(2, '0')).join('');
    const colour = one !== undefined && two !== undefined ? `#${half(writeColour(one, 'hex'), writeColour(two, 'hex'))}` : low.colour;
    const stop = { at: Math.round((low.at + high.at) / 2), colour, key: `${(this.#made += 1)}` };
    this.#stops.push(stop);
    this.#hold(stop);
    this.#paint();
    this.#rows?.querySelector<HTMLInputElement>(`[data-ir-stop="${stop.key}"] input`)?.focus();
    this.#tell();
  }

  #remove(stop: Stop): void {
    if (this.#locked() || this.#stops.length <= LEAST) return;
    const at = this.#stops.indexOf(stop);
    this.#stops.splice(at, 1);
    const next = this.#stops[Math.min(at, this.#stops.length - 1)] as Stop;
    this.#hold(next);
    this.#paint();
    // Focus goes to the stop beside the one taken away, never lost with it.
    this.#rows?.querySelector<HTMLInputElement>(`[data-ir-stop="${next.key}"] input`)?.focus();
    this.#tell();
  }

  #button(): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ir:ir-focus ir:ir-frame-tier ir:min-h-ir-tap ir:min-w-ir-tap ir:cursor-pointer ir:rounded-ir-control ir:bg-ir-surface ir:px-ir-3 ir:font-ir-body ir:text-ir-size-small ir:text-ir-ink';
    return button;
  }

  #row(stop: Stop): HTMLElement {
    const row = document.createElement('div');
    row.dataset['irStop'] = stop.key;
    row.className = 'ir:flex ir:items-center ir:gap-ir-2';
    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = '100';
    input.step = '1';
    input.className = 'ir:ir-focus ir:ir-slider ir:min-h-ir-tap ir:flex-1 ir:min-w-0';
    input.addEventListener('focus', () => this.#hold(stop));
    input.addEventListener('pointerdown', () => this.#hold(stop));
    input.addEventListener('input', event => {
      event.stopPropagation();
      if (!this.#locked()) stop.at = input.valueAsNumber;
      this.#paint();
    });
    input.addEventListener('change', event => {
      event.stopPropagation();
      if (!this.#locked()) this.#tell();
    });
    const off = this.#button();
    off.addEventListener('click', () => this.#remove(stop));
    row.append(input, off);
    return row;
  }

  #build(): void {
    const set = document.createElement('fieldset');
    set.className = 'ir:m-0 ir:flex ir:min-w-0 ir:flex-col ir:gap-ir-2 ir:border-0 ir:p-0';
    const legend = document.createElement('legend');
    legend.className = 'ir:p-0 ir:font-ir-body ir:text-ir-size-small ir:font-medium ir:text-ir-ink';
    const strip = document.createElement('span');
    strip.setAttribute('aria-hidden', 'true');
    // The strip and the sliders run the same way in every language, as a colour square does.
    strip.dir = 'ltr';
    strip.className = 'ir:block ir:min-h-ir-tap ir:rounded-ir-control';
    const rows = document.createElement('div');
    rows.dir = 'ltr';
    rows.className = 'ir:flex ir:flex-col ir:gap-ir-1';
    const add = this.#button();
    add.classList.add('ir:self-start');
    add.addEventListener('click', () => this.#append());
    const sent = document.createElement('input');
    sent.type = 'hidden';
    set.append(legend, strip, rows, add, sent);
    [this.#set, this.#legend, this.#strip, this.#rows, this.#add, this.#sent] = [set, legend, strip, rows, add, sent];
    this.replaceChildren(set);
    this.#listen();
  }

  /** The form it stands in, whose reset puts the given stops back. Let go when the field leaves the page. */
  #form: HTMLFormElement | null = null;
  readonly #reset = (): void => {
    this.#given = undefined;
    queueMicrotask(() => this.update());
  };

  #listen(): void {
    this.#form?.removeEventListener('reset', this.#reset);
    this.#form = this.closest('form');
    this.#form?.addEventListener('reset', this.#reset);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.#set !== undefined) this.#listen();
  }

  disconnectedCallback(): void {
    this.#form?.removeEventListener('reset', this.#reset);
    this.#form = null;
  }

  #paint(): void {
    const rows = this.#rows as HTMLElement;
    const order = this.#ordered();
    this.#strip?.style.setProperty('background', `linear-gradient(to right, ${order.map(one => `${one.colour} ${one.at}%`).join(', ')})`);
    for (const row of [...rows.children] as HTMLElement[]) if (!this.#stops.some(stop => stop.key === row.dataset['irStop'])) row.remove();
    this.#stops.forEach((stop, at) => {
      let row = rows.querySelector<HTMLElement>(`:scope > [data-ir-stop="${stop.key}"]`);
      if (row === null) {
        row = this.#row(stop);
        rows.append(row);
      }
      const input = row.firstElementChild as HTMLInputElement;
      const off = row.lastElementChild as HTMLButtonElement;
      const name = `${this.#word('stoplabel')} ${new Intl.NumberFormat(this.locale()).format(at + 1)}`;
      if (input.valueAsNumber !== stop.at) input.value = String(stop.at);
      input.setAttribute('aria-label', name);
      input.setAttribute('aria-valuetext', `${stop.at}%, ${stop.colour}`);
      input.setAttribute('aria-readonly', String(this.flag('readonly')));
      // The stop in hand is said and drawn: a ring round its row, not a colour alone.
      if (stop.key === this.#held) row.setAttribute('data-ir-held', '');
      else row.removeAttribute('data-ir-held');
      input.setAttribute('aria-current', String(stop.key === this.#held));
      row.classList.toggle('ir:outline', stop.key === this.#held);
      input.style.setProperty('--ir-range', 'transparent');
      input.style.setProperty('--slider-thumb-surface', stop.colour);
      input.style.setProperty('--slider-thumb-hover', stop.colour);
      off.textContent = this.#word('removelabel');
      off.setAttribute('aria-label', `${this.#word('removelabel')} ${name}`);
      // With two left there is nothing to take away, so no button is drawn.
      off.hidden = this.#stops.length <= LEAST || this.#locked();
    });
    const add = this.#add as HTMLButtonElement;
    add.textContent = this.#word('addlabel');
    add.hidden = this.flag('readonly') || this.#stops.length >= MOST;
    const sent = this.#sent as HTMLInputElement;
    sent.name = this.#word('name');
    sent.value = order.map(one => `${one.colour} ${one.at}`).join(', ');
    sent.disabled = this.flag('disabled');
  }

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    if (this.#set === undefined) this.#build();
    const given = this.getAttribute('value') ?? JSON.stringify(this.value ?? []);
    if (given !== this.#given) {
      this.#given = given;
      this.#take(given);
    }
    const colour = this.getAttribute('colour');
    let painted = false;
    if (colour !== this.#painted) {
      this.#painted = colour;
      const found = colour === null ? undefined : readColour(colour);
      const stop = this.#stops.find(one => one.key === this.#held);
      const next = found === undefined ? undefined : writeColour(found, found.a < 1 ? 'hexa' : 'hex');
      if (stop !== undefined && next !== undefined && next !== stop.colour && !this.#locked()) {
        stop.colour = next;
        painted = true;
      }
    }
    (this.#legend as HTMLElement).textContent = this.#word('label');
    this.#paint();
    wireControl(this.#set as HTMLFieldSetElement, this.#word('field'));
    if (painted) queueMicrotask(() => this.#tell());
  }
}

reflect(IrGradientField);
