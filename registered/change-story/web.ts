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
    this.paint('ir:block ir:min-w-0');
    this.setAttribute('role', 'group');
    this.pass(this, 'aria-label', this.getAttribute('label'));

    // The path: six stops on one line, and the dot that travels it.
    const track = box('div', 'ir:relative ir:overflow-x-clip ir:mb-ir-4 ir:pb-ir-4');
    track.setAttribute('aria-hidden', 'true');
    const stops = box('div', 'ir:grid ir:grid-cols-6 ir:gap-ir-1');
    const names = (this.getAttribute('path') ?? '').split('|').map(name => name.trim());
    const marks: HTMLElement[] = [];
    for (let index = 0; index < STOPS; index += 1) {
      const stop = box('span', 'ir:block ir:border-t-[length:calc(var(--rule-width)*3)] ir:border-ir-line ir:pt-ir-2 ir:font-ir-code ir:text-ir-size-small ir:text-ir-muted ir:transition-colors ir:duration-300');
      stop.textContent = names[index] ?? '';
      marks.push(stop);
      stops.append(stop);
    }
    const dot = box('span', 'ir:absolute ir:top-0 ir:left-0 ir:block ir:size-ir-dot ir:-translate-x-1/2 ir:-translate-y-1/2 ir:rounded-full ir:bg-ir-mark-surface ir:outline-[length:calc(var(--rule-width)*2)] ir:outline-ir-ink');
    // The dot rides on a rail as wide as the track, so moving it is a `translate`, which lays nothing out (issue 423).
    const rail = box('span', 'ir:absolute ir:top-0 ir:left-0 ir:block ir:w-full ir:motion-safe:transition-[translate] ir:motion-safe:duration-700 ir:motion-safe:ease-(--ir-spring)');
    rail.append(dot);
    track.append(stops, rail);

    // The lines. All six are in the page from the start.
    const lines = box('div', 'ir:grid ir:gap-ir-2');
    const rows = LINES.map((line, index) => {
      const row = box('div', `ir:grid ir:grid-cols-[5.5em_1fr] ir:gap-ir-3 ir:border-s-[length:calc(var(--rule-width)*4)] ir:px-ir-3 ir:py-ir-2 ir:font-ir-code ir:text-ir-size-small ir:text-ir-ink ir:motion-safe:transition-[translate] ir:motion-safe:duration-500 ${line.end === 'refused' ? 'ir:border-ir-danger' : line.end === 'accepted' ? 'ir:border-ir-action' : 'ir:border-ir-line'}`);
      const who = box('span', 'ir:text-ir-muted');
      who.textContent = this.getAttribute(line.who) ?? '';
      const says = box('span', 'ir:min-w-0 ir:[overflow-wrap:anywhere]');
      const [first = '', ...rest] = (this.getAttribute(LINE_NAMES[index] ?? '') ?? '').split('|');
      if (rest.length === 0) says.textContent = first;
      else {
        const verdict = box('span', 'ir:font-bold');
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
      rail.style.translate = `${((at + 0.5) / STOPS) * 100}% 0`;
      marks.forEach((mark, index) => mark.classList.toggle('ir:text-ir-ink', index <= at));
    };
    const show = (row: HTMLElement, shown: boolean): void => {
      // A line not reached yet keeps full contrast (WCAG 1.4.3). It is told apart by a dashed edge, which turns solid when it is said.
      row.classList.toggle('ir:border-dashed', !shown);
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
