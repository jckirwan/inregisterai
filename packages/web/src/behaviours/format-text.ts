import { partAt, setAttr, text, type Behaviour } from './behaviour.ts';

/** What the editor offers. Read by name, so this behaviour brings none of the editor's code with it. */
interface Editor extends HTMLElement {
  format?: (command: string, address?: string) => void;
  formats?: () => string[];
}

/** The commands that are either on or off where the selection is, so their button says which. */
const STATES = new Set(['bold', 'emphasis', 'underline', 'strike', 'code', 'link', 'paragraph', 'heading-2', 'heading-3', 'heading-4', 'quote', 'bullets', 'numbered', 'code-block', 'highlight', 'subscript', 'superscript', 'align-start', 'align-center', 'align-end', 'align-justify']);

/**
 * `format-text`: a button that does one thing to the selection of a rich text editor. On a toggle button it says whether
 * that is on where the selection is, with `pressed`.
 */
export const behaviour: Behaviour = {
  name: 'format-text',
  attach(context) {
    const { element } = context;
    let editor: Editor | null = null;
    let command = '';
    let address = '';
    const show = (): void => {
      if (element.localName !== 'ir-toggle-button' || !STATES.has(command)) return;
      setAttr(element, 'pressed', String(editor?.formats?.().includes(command) === true));
    };
    const press = (): void => {
      if (context.control().hasAttribute('data-ir-disabled')) return;
      editor?.format?.(command, address);
      show();
    };
    // A toggle button's own change is about the button, and would be heard as the change of the text by what holds them both.
    const own = (event: Event): void => {
      if (event.target === element) event.stopPropagation();
    };
    element.addEventListener('click', press);
    element.addEventListener('change', own);
    return {
      update(reads) {
        command = text(reads['command']);
        address = text(reads['address']);
        const next = partAt(element, reads['editor']) as Editor | null;
        if (next !== editor) {
          editor?.removeEventListener('ir-selection', show);
          editor = next;
          editor?.addEventListener('ir-selection', show);
        }
        setAttr(context.control(), 'aria-controls', editor?.querySelector('[role="textbox"]')?.id);
        show();
      },
      detach() {
        element.removeEventListener('click', press);
        element.removeEventListener('change', own);
        editor?.removeEventListener('ir-selection', show);
      },
    };
  },
};
