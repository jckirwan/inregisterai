import { partAt, type Behaviour } from './behaviour.ts';

const MARK = 'data-ir-print';

/** Prints one part of a page and nothing else, by marking it and what holds it for that one print. */
export function printOf(view: Window | null): { print(part: HTMLElement): void; clear(): void } {
  let marked: Element[] = [];
  const clear = (): void => {
    for (const one of marked) one.removeAttribute(MARK);
    marked = [];
    view?.removeEventListener('afterprint', clear);
  };
  return {
    clear,
    print(part) {
      if (typeof view?.print !== 'function') return;
      clear();
      part.setAttribute(MARK, 'part');
      marked.push(part);
      let up: Element | null = part;
      while (up !== null) {
        const root: Node = up.getRootNode();
        up = up.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
        if (up === null) break;
        up.setAttribute(MARK, 'path');
        marked.push(up);
      }
      view.addEventListener('afterprint', clear);
      view.print();
    },
  };
}

/**
 * `print-part`: a press prints the part it points at and nothing else, through the browser's own print window, where it can also be
 * saved as a PDF. The part and what holds it are marked for that one print, and the stylesheet leaves out everything beside them.
 */
export const behaviour: Behaviour = {
  name: 'print-part',
  attach(context) {
    const { element } = context;
    const view = element.ownerDocument.defaultView;
    let part: HTMLElement | null = null;
    const printer = printOf(view);
    const go = (): void => {
      if (part !== null && !context.control().hasAttribute('data-ir-disabled')) printer.print(part);
    };
    element.addEventListener('click', go);
    return {
      update(reads) {
        part = partAt(element, reads['part']);
        element.hidden = part === null || typeof view?.print !== 'function';
      },
      detach() {
        printer.clear();
        element.removeEventListener('click', go);
      },
    };
  },
};
