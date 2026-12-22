import type { Behaviour } from './behaviour.ts';

/**
 * `within-count`: raises `past` with the last page when the page being shown is past it, such as an old link to page 9 of a
 * list that now has 5. It says nothing while `settled` is false, when the count may answer an older question.
 */
export const behaviour: Behaviour = {
  name: 'within-count',
  attach(context) {
    let told = '';
    let gone = false;
    return {
      update(reads) {
        const current = Number(reads['current']);
        const count = Number(reads['count']);
        const past = reads['settled'] !== false && Number.isInteger(count) && count >= 1 && current > count;
        const now = past ? `${current}/${count}` : '';
        if (now === told) return;
        told = now;
        // Raised after the drawing that found it, so the change it makes is its own walk of the page.
        if (past) queueMicrotask(() => void (gone || told !== now || context.raise('past', { page: count })));
      },
      detach() {
        gone = true;
      },
    };
  },
};
