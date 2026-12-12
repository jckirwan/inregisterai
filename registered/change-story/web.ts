// A company would import this from the product's package ("@inregister/web/block"). This folder sits beside the product in one repository, so it reaches the same file by path.
import { IrBlock, reflect } from '../../packages/web/src/blocks/base.ts';

/** The six lines of the story: who speaks, how it ends, and where the change has got to along the path when it is said. */
const LINES: readonly { readonly who: 'agent' | 'registry'; readonly end: 'ask' | 'refused' | 'accepted'; readonly at: number }[] = [
  { who: 'agent', end: 'ask', at: 1 },
  { who: 'registry', end: 'refused', at: 2 },
  { who: 'agent', end: 'ask', at: 1 },
  { who: 'registry', end: 'refused', at: 2 },
  { who: 'agent', end: 'ask', at: 3 },
  { who: 'registry', end: 'accepted', at: 5 },
];

const STOPS = 6;
/** The setting that holds what is said on each line, in order. */
const LINE_NAMES = ['askone', 'replyone', 'asktwo', 'replytwo', 'askthree', 'replythree'] as const;

/** How long each line waits for the one before it. */
const PACE = 1500;

function box(tag: 'div' | 'span', classes: string): HTMLElement {
  const made = tag === 'div' ? document.createElement('div') : document.createElement('span');
  made.className = classes;
  return made;
}

/**
 * `ir-change-story`: one change told line by line, with a dot that follows it along the path it takes.
 * Text slots: `label` (what this is, for a screen reader), `path` (the six stops, separated by upright bars),
 * `agent` and `registry` (what the two speakers are called), and `askone`, `replyone`, `asktwo`, `replytwo`, `askthree` and `replythree` (what each says, in turn:
 * the agent asks, the registry answers, three times). A registry line may open with its verdict and an upright bar.
 *
 * This block is registered from outside the product, the way a company registers its own.
 *
 * The story plays once, when it is scrolled into view. The dot goes as far as the change gets: a refused change turns
 * back at the check. A person who asked for less motion sees every line at once, with the dot at the end.
 * Every line is real text the whole time, so a screen reader and a search engine read all of it.
 */
export class IrChangeStory extends IrBlock {
  static readonly observedAttributes = ['label', 'path', 'agent', 'registry', 'askone', 'replyone', 'asktwo', 'replytwo', 'askthree', 'replythree'] as const;

  #watch: IntersectionObserver | undefined;
  #timers: ReturnType<typeof setTimeout>[] = [];

  disconnectedCallback(): void {
    this.#watch?.disconnect();
    this.#watch = undefined;
    for (const timer of this.#timers) clearTimeout(timer);
    this.#timers = [];
  }

  protected override update(): void {
    this.paint('block min-w-0');
    this.setAttribute('role', 'group');
    this.pass(this, 'aria-label', this.getAttribute('label'));

    // The path: six stops on one line, and the dot that travels it.
    const track = box('div', 'relative mb-ir-4 pb-ir-4');
    track.setAttribute('aria-hidden', 'true');
    const stops = box('div', 'grid grid-cols-6 gap-ir-1');
    const names = (this.getAttribute('path') ?? '').split('|').map(name => name.trim());
    const marks: HTMLElement[] = [];
    for (let index = 0; index < STOPS; index += 1) {
      const stop = box('span', 'block border-t-[length:calc(var(--rule-width)*3)] border-ir-line pt-ir-2 font-ir-code text-ir-size-small text-ir-muted transition-colors duration-300');
      stop.textContent = names[index] ?? '';
      marks.push(stop);
      stops.append(stop);
    }
    const dot = box('span', 'absolute top-0 block size-ir-dot -translate-x-1/2 -translate-y-1/2 rounded-full bg-ir-mark-surface outline-[length:calc(var(--rule-width)*2)] outline-ir-ink motion-safe:transition-[left] motion-safe:duration-700 motion-safe:ease-(--ir-spring)');
    track.append(stops, dot);

    // The lines. All six are in the page from the start.
    const lines = box('div', 'grid gap-ir-2');
    const rows = LINES.map((line, index) => {
      const row = box('div', `grid grid-cols-[5.5em_1fr] gap-ir-3 border-s-[length:calc(var(--rule-width)*4)] px-ir-3 py-ir-2 font-ir-code text-ir-size-small text-ir-ink motion-safe:transition-[translate] motion-safe:duration-500 ${line.end === 'refused' ? 'border-ir-danger' : line.end === 'accepted' ? 'border-ir-action' : 'border-ir-line'}`);
      const who = box('span', 'text-ir-muted');
      who.textContent = this.getAttribute(line.who) ?? '';
      const says = box('span', 'min-w-0 [overflow-wrap:anywhere]');
      const [first = '', ...rest] = (this.getAttribute(LINE_NAMES[index] ?? '') ?? '').split('|');
      if (rest.length === 0) says.textContent = first;
      else {
        const verdict = box('span', 'font-bold');
        verdict.textContent = first.trim();
        const told = box('span', '');
        told.textContent = ` ${rest.join('|').trim()}`;
        says.append(verdict, told);
      }
      row.append(who, says);
      return row;
    });
    lines.append(...rows);
    this.replaceChildren(track, lines);

    const place = (at: number): void => {
      dot.style.left = `${((at + 0.5) / STOPS) * 100}%`;
      marks.forEach((mark, index) => mark.classList.toggle('text-ir-ink', index <= at));
    };
    const show = (row: HTMLElement, shown: boolean): void => {
      // A line not reached yet keeps full contrast (WCAG 1.4.3). It is told apart by a dashed edge, which turns solid when it is said.
      row.classList.toggle('border-dashed', !shown);
      row.style.translate = shown ? '0 0' : '0 0.4em';
    };

    this.disconnectedCallback();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in globalThis)) {
      place(STOPS - 1);
      return;
    }
    // Waiting to be scrolled to: the lines have dashed edges, and the dot is with the agent.
    place(0);
    for (const row of rows) show(row, false);
    this.#watch = new IntersectionObserver(
      entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        this.#watch?.disconnect();
        LINES.forEach((line, index) => {
          this.#timers.push(
            setTimeout(() => {
              show(rows[index] as HTMLElement, true);
              place(line.at);
              // A refused change goes back to where it came from.
              if (line.end === 'refused') this.#timers.push(setTimeout(() => place(0), PACE * 0.55));
            }, PACE * index + 300),
          );
        });
      },
      { threshold: 0.35 },
    );
    this.#watch.observe(this);
  }
}

reflect(IrChangeStory);
