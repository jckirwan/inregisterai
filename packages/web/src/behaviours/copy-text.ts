import { copyWords } from './copy.ts';
import { text, type Behaviour } from './behaviour.ts';

/**
 * `copy-text`: a press puts the words it reads on the clipboard. `copied` is raised once they are there, and `failed` when they
 * are not: the browser refused, the page is not served over https, or there is nothing to copy. So the page never says "Copied"
 * for words that were not. It acts only on a press, which the browser asks for too.
 */
export const behaviour: Behaviour = {
  name: 'copy-text',
  attach(context) {
    let words = '';
    let attached = true;
    const go = (): void => {
      if (context.control().hasAttribute('data-ir-disabled')) return;
      void copyWords(words).then(done => {
        if (attached) void context.raise(done ? 'copied' : 'failed');
      });
    };
    context.element.addEventListener('click', go);
    return {
      update(reads) {
        words = text(reads['text']);
      },
      detach() {
        attached = false;
        context.element.removeEventListener('click', go);
      },
    };
  },
};
