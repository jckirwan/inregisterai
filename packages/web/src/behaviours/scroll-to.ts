import { partAt, text, truth, type Behaviour } from './behaviour.ts';

const PLACES = ['start', 'center', 'end'] as const;
type Place = (typeof PLACES)[number];

/**
 * `scroll-to`: brings one part, or one item of a list, into view when the page names another: a saved place when it is first
 * drawn, a new turn held near the top, or a message a person asked to go to (0208). A box that scrolls is the only thing
 * moved; a part that does not scroll moves the page. Focus is never moved. A person who asked for less motion is taken there
 * at once, and so is everyone the first time.
 *
 * With `keeps`, what a person is reading stays where it is when items are added above it, as older messages load.
 * With `peek`, a step of the space scale, what is brought to the start stands that far below the top, so the end of the one
 * above it shows. A short last turn gets the room under it that it needs to get there, and gives it up as the reply grows.
 */
export const behaviour: Behaviour = {
  name: 'scroll-to',
  attach(context) {
    const { element } = context;
    let last: string | undefined;
    let started = false;
    let keeps = false;
    let held: { readonly item: HTMLElement; readonly from: number } | undefined;

    const scrolls = (): boolean => element.scrollHeight > element.clientHeight;
    /** The rows a person reads: the atom's items, or what stands inside the one box that holds them all. */
    const rows = (): readonly HTMLElement[] => {
      let found: readonly HTMLElement[] = context.items().map(one => one.element);
      while (found.length === 1 && found[0]!.firstElementChild?.localName.startsWith('ir-') === true) found = [...found[0]!.children] as HTMLElement[];
      return found;
    };
    const note = (): void => {
      if (!keeps) return;
      const top = element.getBoundingClientRect().top;
      const item = rows().find(one => one.getBoundingClientRect().bottom > top);
      held = item === undefined ? undefined : { item, from: item.getBoundingClientRect().top - top };
    };
    const hold = (): void => {
      if (!keeps || held === undefined || !held.item.isConnected) return;
      element.scrollTop += held.item.getBoundingClientRect().top - element.getBoundingClientRect().top - held.from;
    };
    /** The step of the space scale left showing above what was brought to the start, in pixels. */
    let peek = 0;
    /** The part brought to the start with a peek, which may need room under the rows to get there. */
    let turn: HTMLElement | undefined;
    let padded = false;
    const spaceOf = (part: HTMLElement, step: number): number => {
      const was = part.style.scrollMarginBlockStart;
      part.style.scrollMarginBlockStart = `var(--space-${step})`;
      const pixels = Number.parseFloat(getComputedStyle(part).scrollMarginTop) || 0;
      part.style.scrollMarginBlockStart = was;
      return pixels;
    };
    /** Where the box must stand for the turn to be at its start, with the peek above it. */
    const startOf = (part: HTMLElement): number => element.scrollTop + part.getBoundingClientRect().top - element.getBoundingClientRect().top - peek;
    const noRoom = (): void => {
      if (padded) element.style.removeProperty('padding-block-end');
      padded = false;
    };
    /** Room under the rows, as much as the turn lacks to reach the start and no more, so it goes as the rows below it grow. */
    const makeRoom = (): void => {
      const at = element.scrollTop;
      noRoom();
      if (turn === undefined || !turn.isConnected || !scrolls()) return;
      const short = startOf(turn) - (element.scrollHeight - element.clientHeight);
      if (short > 0) {
        // The stylesheet's own room is marked important, so this is too.
        element.style.setProperty('padding-block-end', `${Math.ceil(short + (Number.parseFloat(getComputedStyle(element).paddingBottom) || 0))}px`, 'important');
        padded = true;
      }
      element.scrollTop = at;
    };
    const bring = (part: HTMLElement, place: Place, now: boolean): void => {
      const behavior: ScrollBehavior = now || context.lessMotion() ? 'instant' : 'smooth';
      if (!scrolls()) {
        part.scrollIntoView?.({ block: place, behavior });
        return;
      }
      const box = element.getBoundingClientRect();
      const at = part.getBoundingClientRect();
      const room = box.height - at.height;
      const wanted = place === 'start' ? peek : place === 'center' ? room / 2 : room;
      turn = place === 'start' && peek > 0 ? part : undefined;
      makeRoom();
      element.scrollTo?.({ top: element.scrollTop + at.top - box.top - wanted, behavior });
    };

    element.addEventListener('scroll', note, { passive: true });
    /** Rows that come inside a box of the atom are no change to its items, so they are watched for where there is something to hold. */
    let watch: MutationObserver | undefined;
    return {
      itemsChanged() {
        hold();
        makeRoom();
      },
      update(reads) {
        keeps = truth(reads['keeps']);
        const step = reads['peek'];
        peek = typeof step === 'number' && step > 0 ? spaceOf(element, step) : 0;
        if ((keeps || peek > 0) && watch === undefined && typeof MutationObserver === 'function') {
          watch = new MutationObserver(() => {
            hold();
            makeRoom();
          });
          watch.observe(element, { childList: true, subtree: true, characterData: true });
        }
        const key = text(reads['key']);
        const to = text(reads['to']);
        const wanted = key !== '' ? `key:${key}` : to;
        const place = PLACES.find(one => one === text(reads['place'])) ?? 'start';
        if (wanted === '' || wanted === last) {
          last = wanted;
          note();
          return;
        }
        const first = !started;
        // Looked for once the page is in place: the part may be drawn after the box, and has no size before that.
        const go = (): void => {
          const part = key !== '' ? (context.items().find(one => one.key === key)?.element ?? context.keyed?.(key)) : partAt(element, to);
          if (part === undefined || part === null) return;
          last = wanted;
          started = true;
          bring(part, place, first);
          note();
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(go);
        else go();
      },
      detach() {
        watch?.disconnect();
        noRoom();
        element.removeEventListener('scroll', note);
      },
    };
  },
};
