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
/** Each stop is drawn and found again on every paint, so their number is bounded. */
const MOST = 32;

/** The two stops of one nobody has given: the darkest and the lightest. */
const ends = (): readonly { at: number; colour: string }[] => [
  { at: 0, colour: writeColour({ h: 0, s: 0, v: 0, a: 1 }, 'hex') },
  { at: 100, colour: writeColour({ h: 0, s: 0, v: 1, a: 1 }, 'hex') },
];

/** A colour as this block writes it, or nothing where the words are none. */
function written(words: unknown): string | undefined {
  const found = typeof words === 'string' ? readColour(words) : undefined;
  return found === undefined ? undefined : writeColour(found, found.a < 1 ? 'hexa' : 'hex');
}

/**
 * `ir-gradient-field`: the colour stops of a gradient on one track (0214). Props: `field`, `value`, `colour`, `disabled`,
 * `reason`, `readonly`. Text slots: `label`, `stoplabel`. Events: `change` and `pick`, each with `{ value, stops, key, colour, more }`.
 *
 * Each stop is a slider of the ARIA Authoring Practices on the track: arrows, Page keys, Home and End move it, Insert adds one in
 * the widest gap and Delete takes it away. One press on the track moves the stop in hand, so nothing needs a drag. The buttons
 * that add and remove, the colour picker and the words a form sends are other blocks, joined by the `gradient-editor` recipe:
 * `more` is the list holding the stop an add would make, and `key` names the stop in hand.
 */
export class IrGradientField extends IrBlock {
  static readonly observedAttributes = ['field', 'value', 'colour', 'disabled', 'reason', 'readonly', 'label', 'stoplabel'] as const;

  declare value: unknown;
  declare colour: string;

  #stops: Stop[] = [];
  #held = '';
  #count = 0;
  #given: string | undefined;
  #painted: string | null = null;
  #track: HTMLElement | undefined;
  /** A server's thumbs not yet taken over, and the ones this block has made its own. */
  #spare: Element[] = [];
  readonly #thumbs = new Set<Element>();
  /** Nothing has been given yet, so the two stops held stand for none. */
  #blank = false;

  #locked(): boolean {
    return this.flag('readonly') || this.flag('disabled');
  }

  #ordered(of: readonly Stop[] = this.#stops): Stop[] {
    return [...of].sort((one, two) => one.at - two.at);
  }

  #nextKey(): string {
    do this.#count += 1;
    while (this.#stops.some(stop => stop.key === `s${this.#count}`));
    return `s${this.#count}`;
  }

  #words(): string {
    return this.#ordered().map(one => `${one.colour} ${one.at}`).join(', ');
  }

  /** The stops the page gives. True where they are not the ones held already. */
  #take(given: unknown): boolean {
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
      const { at, colour, key } = (one ?? {}) as { at?: unknown; colour?: unknown; key?: unknown };
      const found = written(colour);
      return found === undefined ? [] : [{ at: Math.min(100, Math.max(0, Math.round(Number(at) || 0))), colour: found, key: typeof key === 'string' ? key : '' }];
    });
    // Fewer than two is no gradient: what is held stays, and the page is told again.
    if (read.length < LEAST && this.#stops.length >= LEAST) return true;
    const before = this.#words();
    // The first stops given take the place of the two that stood for none, and take their names.
    if (this.#blank && read.length >= LEAST) {
      this.#stops = [];
      this.#count = 0;
    }
    this.#blank = read.length < LEAST;
    const held = this.#ordered().findIndex(stop => stop.key === this.#held);
    const known = new Set(this.#stops.map(stop => stop.key));
    this.#stops = [];
    for (const one of read.length < LEAST ? ends().map(end => ({ ...end, key: '' })) : read) this.#stops.push({ ...one, key: /^[a-z0-9-]+$/i.test(one.key) && !this.#stops.some(stop => stop.key === one.key) ? one.key : this.#nextKey() });
    const added = known.size === 0 ? undefined : this.#stops.find(stop => !known.has(stop.key));
    const stays = this.#stops.find(stop => stop.key === this.#held);
    this.#held = (added ?? stays ?? this.#ordered()[Math.max(0, Math.min(held, this.#stops.length - 1))] as Stop).key;
    return before !== this.#words();
  }

  /** The stop an add would make: half way along the widest gap, in the colour half way between. */
  #between(): Stop {
    const order = this.#ordered();
    let [low, high] = [order[0] as Stop, order[1] as Stop];
    for (let at = 1; at < order.length - 1; at += 1) if ((order[at + 1] as Stop).at - (order[at] as Stop).at > high.at - low.at) [low, high] = [order[at] as Stop, order[at + 1] as Stop];
    const half = (part: number): number => Math.round((parseInt(low.colour.slice(1 + part * 2, 3 + part * 2), 16) + parseInt(high.colour.slice(1 + part * 2, 3 + part * 2), 16)) / 2);
    const colour = `#${[0, 1, 2].map(part => half(part).toString(16).padStart(2, '0')).join('')}`;
    let key = 1;
    while (this.#stops.some(stop => stop.key === `n${key}`)) key += 1;
    return { at: Math.round((low.at + high.at) / 2), colour, key: `n${key}` };
  }

  #tell(event: 'change' | 'pick'): void {
    // Stops a person has changed stand for themselves.
    if (event === 'change') this.#blank = false;
    const stops = this.#ordered().map(({ at, colour, key }) => ({ at, colour, key }));
    const colour = this.#stops.find(stop => stop.key === this.#held)?.colour ?? '';
    this.raise(event, { value: this.#words(), stops, key: this.#held, colour, more: this.#stops.length < MOST ? [this.#between()] : [] });
  }

  #hold(stop: Stop): void {
    if (this.#held === stop.key) return;
    this.#held = stop.key;
    this.#paint();
    this.#tell('pick');
  }

  #thumbOf(key: string): HTMLElement | null {
    return this.#track?.querySelector<HTMLElement>(`[data-ir-stop="${key}"]`) ?? null;
  }

  #move(stop: Stop, at: number): void {
    stop.at = Math.min(100, Math.max(0, Math.round(at)));
    this.#paint();
  }

  #key(stop: Stop, event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const to: Partial<Record<string, number>> = { ArrowRight: stop.at + 1, ArrowUp: stop.at + 1, ArrowLeft: stop.at - 1, ArrowDown: stop.at - 1, PageUp: stop.at + 10, PageDown: stop.at - 10, Home: 0, End: 100 };
    const found = to[event.key];
    if (found === undefined && !['Insert', 'Delete', 'Backspace'].includes(event.key)) return;
    event.preventDefault();
    if (this.#locked()) return;
    if (found !== undefined) {
      this.#move(stop, event.shiftKey && event.key.startsWith('Arrow') ? stop.at + (found - stop.at) * 10 : found);
      return this.#tell('change');
    }
    if (event.key === 'Insert') {
      if (this.#stops.length >= MOST) return;
      const made = this.#between();
      const added = { ...made, key: this.#nextKey() };
      this.#stops.push(added);
      this.#held = added.key;
    } else {
      if (this.#stops.length <= LEAST) return;
      const at = this.#ordered().indexOf(stop);
      this.#stops.splice(this.#stops.indexOf(stop), 1);
      this.#held = (this.#ordered()[Math.min(at, this.#stops.length - 1)] as Stop).key;
    }
    this.#paint();
    // Focus goes to the stop added, or the one beside the one taken away, never lost with it.
    this.#thumbOf(this.#held)?.focus();
    this.#tell('change');
  }

  #build(): void {
    // What a server drew is taken over, its thumbs one by one as the stops are painted.
    const track = this.claim(this.querySelector(':scope > div[data-ir-track]') ?? this.querySelector(':scope > div:not([data-ir-reason])'), 'div');
    // Stripped now, so none is taken for a thumb of a stop before it is taken over.
    this.#spare = [...track.children].map(thumb => this.claim(thumb, 'span'));
    this.#thumbs.clear();
    track.setAttribute('role', 'group');
    track.setAttribute('data-ir-track', '');
    // The track runs the same way in every language, as a colour square does.
    track.dir = 'ltr';
    track.className = 'ir:min-h-ir-tap ir:rounded-ir-control';
    let pressed: Stop | undefined;
    const along = (event: PointerEvent): number => {
      const box = track.getBoundingClientRect();
      return ((event.clientX - box.left) / box.width) * 100;
    };
    track.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      const key = (event.target as Element).closest<HTMLElement>('[data-ir-stop]')?.dataset['irStop'];
      const on = this.#stops.find(stop => stop.key === key);
      if (on !== undefined) this.#hold(on);
      pressed = this.#locked() ? undefined : (on ?? this.#stops.find(stop => stop.key === this.#held));
      if (pressed === undefined) return;
      event.preventDefault();
      track.setPointerCapture?.(event.pointerId);
      this.#thumbOf(pressed.key)?.focus({ preventScroll: true });
      // A press beside the stops brings the one in hand there; a press on a stop only takes it.
      if (on === undefined) this.#move(pressed, along(event));
    });
    track.addEventListener('pointermove', event => {
      if (pressed !== undefined) this.#move(pressed, along(event));
    });
    track.addEventListener('pointerup', () => {
      if (pressed === undefined) return;
      pressed = undefined;
      this.#tell('change');
    });
    track.addEventListener('pointercancel', () => (pressed = undefined));
    this.#track = track;
    if (track.parentNode !== this) this.prepend(track);
    this.keepOnly(this, track);
  }

  /** Tab goes along the track. The thumb in focus is not moved, since that would take its focus: the others go round it. */
  #sort(thumbs: readonly HTMLElement[]): void {
    const track = this.#track as HTMLElement;
    if (thumbs.every((thumb, at) => track.children[at] === thumb)) return;
    const focus = thumbs.indexOf(this.ownerDocument.activeElement as HTMLElement);
    for (const thumb of thumbs.slice(0, Math.max(0, focus))) track.insertBefore(thumb, thumbs[focus] as HTMLElement);
    for (const thumb of thumbs.slice(focus + 1)) track.append(thumb);
  }

  #paint(): void {
    const track = this.#track as HTMLElement;
    const order = this.#ordered();
    track.style.background = `linear-gradient(to right, ${order.map(one => `${one.colour} ${one.at}%`).join(', ')})`;
    for (const thumb of [...track.children] as HTMLElement[]) {
      if (this.#thumbs.has(thumb) && !this.#stops.some(stop => stop.key === thumb.dataset['irStop'])) thumb.remove();
    }
    order.forEach((stop, at) => {
      let thumb = this.#thumbOf(stop.key);
      if (thumb === null) {
        thumb = this.claim(this.#spare.shift(), 'span');
        this.keepOnly(thumb);
        this.#thumbs.add(thumb);
        thumb.dataset['irStop'] = stop.key;
        thumb.tabIndex = 0;
        thumb.setAttribute('role', 'slider');
        thumb.className = 'ir:ir-focus';
        thumb.addEventListener('focus', () => {
          const now = this.#stops.find(one => one.key === stop.key);
          if (now !== undefined) this.#hold(now);
        });
        thumb.addEventListener('keydown', event => {
          const now = this.#stops.find(one => one.key === stop.key);
          if (now !== undefined) this.#key(now, event);
        });
        if (thumb.parentNode !== track) track.append(thumb);
      }
      thumb.style.insetInlineStart = `${stop.at}%`;
      thumb.style.setProperty('--ir-colour', stop.colour);
      thumb.setAttribute('aria-label', `${this.getAttribute('stoplabel') ?? ''} ${new Intl.NumberFormat(this.locale()).format(at + 1)}`);
      thumb.setAttribute('aria-valuemin', '0');
      thumb.setAttribute('aria-valuemax', '100');
      thumb.setAttribute('aria-valuenow', String(stop.at));
      thumb.setAttribute('aria-valuetext', `${stop.at}%, ${stop.colour}`);
      thumb.setAttribute('aria-readonly', String(this.flag('readonly')));
      thumb.setAttribute('aria-disabled', String(this.flag('disabled')));
      // The stop in hand is said, and drawn larger: not by colour alone.
      thumb.setAttribute('aria-current', String(stop.key === this.#held));
    });
    this.keepOnly(track, ...this.#thumbs);
    this.#sort(order.map(stop => this.#thumbOf(stop.key) as HTMLElement));
  }

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    if (this.#track === undefined || this.#track.parentElement !== this) this.#build();
    const track = this.#track as HTMLElement;
    const given = this.getAttribute('value') ?? JSON.stringify(this.value ?? []);
    const first = this.#given === undefined || this.#blank;
    let changed = false;
    if (given !== this.#given) {
      this.#given = given;
      changed = this.#take(given) && !first;
    }
    const colour = this.getAttribute('colour');
    if (colour !== this.#painted) {
      this.#painted = colour;
      const stop = this.#stops.find(one => one.key === this.#held);
      const next = written(colour);
      if (stop !== undefined && next !== undefined && next !== stop.colour && !this.#locked()) {
        stop.colour = next;
        changed = true;
      }
    }
    track.setAttribute('aria-label', this.getAttribute('label') ?? '');
    this.#paint();
    wireControl(track, this.getAttribute('field') ?? '');
    // What is beside it learns the stop in hand and the words once, without a person having to touch it.
    if (changed) queueMicrotask(() => this.#tell('change'));
    else if (first) queueMicrotask(() => this.#tell('pick'));
  }
}

reflect(IrGradientField);
