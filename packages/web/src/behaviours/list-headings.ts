import { nextId } from '../blocks/ids.ts';
import type { Behaviour } from './behaviour.ts';

/**
 * `list-headings` (0230): tells the page what headings the atom holds, each time that changes, so a list of contents is made from
 * the page itself. It raises `headings` with an entry for each, in page order: `to` is `#` and the heading's id, `label` its own
 * words and `rank` its level. A heading with no id is given one, and keeps any it has. A heading that is hidden is left out.
 */
export const behaviour: Behaviour = {
  name: 'list-headings',
  attach(context) {
    const { element } = context;
    let deepest = 3;
    let told = '';
    let queued = false;
    const tell = (): void => {
      queued = false;
      const entries = [...element.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6')].flatMap(heading => {
        const rank = Number(heading.localName.slice(1));
        const label = heading.textContent?.trim() ?? '';
        if (rank > deepest || label === '' || heading.closest('[hidden]') !== null) return [];
        if (heading.id === '') heading.id = nextId('ir-heading');
        return [{ to: `#${heading.id}`, label, rank }];
      });
      const now = JSON.stringify(entries);
      if (now === told) return;
      told = now;
      context.raise('headings', { entries });
    };
    // The headings are drawn after the box, and may come and go, so it looks once the page is in place, and again on a change.
    const soon = (): void => {
      if (queued) return;
      queued = true;
      queueMicrotask(tell);
    };
    const watch = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(soon);
    watch?.observe(element, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
    return {
      itemsChanged: soon,
      update(reads) {
        deepest = typeof reads['deepest'] === 'number' ? reads['deepest'] : 3;
        soon();
      },
      detach() {
        watch?.disconnect();
      },
    };
  },
};
