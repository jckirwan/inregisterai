import { partAt, type Behaviour } from './behaviour.ts';
import { printOf } from './print-part.ts';

/**
 * `print-when-asked`: prints the atom it sits on, or the part it points at, each time the number `asked` goes up. It is how a
 * button in one composition has a part of another printed: the button's composition raises an event, what holds both adds one to
 * a value, and the value is given to this. The number the atom is first drawn with prints nothing.
 */
export const behaviour: Behaviour = {
  name: 'print-when-asked',
  attach(context) {
    const { element } = context;
    const view = element.ownerDocument.defaultView;
    const printer = printOf(view);
    let seen: number | undefined;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    return {
      update(reads) {
        const asked = typeof reads['asked'] === 'number' ? reads['asked'] : 0;
        const again = seen !== undefined && asked > seen;
        seen = asked;
        if (!again) return;
        clearTimeout(waiting);
        // Once the press that asked has finished, so a menu it was chosen from has closed and the page is as it will stay.
        waiting = setTimeout(() => {
          const part = reads['part'] === undefined ? element : partAt(element, reads['part']);
          if (part !== null) printer.print(part);
        });
      },
      detach() {
        clearTimeout(waiting);
        printer.clear();
      },
    };
  },
};
