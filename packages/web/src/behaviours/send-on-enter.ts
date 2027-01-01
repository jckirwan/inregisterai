import { partAt, type Behaviour } from './behaviour.ts';

/**
 * `send-on-enter`: Enter in a field of several lines sends its form, and Shift with Enter makes a line. An Enter something else
 * took, such as a choice from a list of names, is left alone, as is one while a character is being composed. An empty field
 * sends nothing and takes no blank line.
 */
export const behaviour: Behaviour = {
  name: 'send-on-enter',
  attach(context) {
    const { element } = context;
    let root: Node | undefined;
    // Heard at the root, after whatever else on the way takes Enter.
    const onKey = (heard: Event): void => {
      const event = heard as KeyboardEvent;
      const control = context.control();
      if (event.target !== control || !(control instanceof HTMLTextAreaElement)) return;
      if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.defaultPrevented) return;
      const form = control.form;
      if (form === null || control.readOnly) return;
      event.preventDefault();
      if (control.value.trim() !== '' && !event.repeat) form.requestSubmit();
    };
    return {
      update(reads) {
        const control = context.control();
        if (control.isConnected && root === undefined) {
          root = control.getRootNode();
          root.addEventListener('keydown', onKey);
        }
        control.setAttribute('enterkeyhint', 'send');
        const notice = partAt(element, reads['notice']);
        const words = notice?.querySelector('[id]') ?? notice;
        const ids = (control.getAttribute('aria-describedby') ?? '').split(' ').filter(id => id !== '');
        if (words !== null && words.id !== '' && !ids.includes(words.id)) control.setAttribute('aria-describedby', [...ids, words.id].join(' '));
      },
      detach() {
        root?.removeEventListener('keydown', onKey);
        root = undefined;
      },
    };
  },
};
