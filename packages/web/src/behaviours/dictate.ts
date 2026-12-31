import { partAt, setAttr, type Behaviour } from './behaviour.ts';
import { isSecretControl } from '../contract/controls.ts';

/** The parts of the browser's speech recognition this uses. */
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { readonly resultIndex: number; readonly results: ArrayLike<ArrayLike<{ readonly transcript: string }> & { readonly isFinal: boolean }> }) => void) | null;
  onerror: ((event: { readonly error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

/** `words` as they go in after `before`: with a space between where there is none. */
export const spaced = (before: string, words: string): string => `${before === '' || /\s$/.test(before) ? '' : ' '}${words.trim()}`;

/**
 * `dictate`: a button that writes what a person says into the field `field` points at. A press starts the browser's own speech
 * recognition, which asks the person for the microphone, and another press or Escape stops it. Words go in at the caret as each
 * is heard for good. `listening` says when it runs, `heard` the words, `failed` that it could not. Where the browser has no
 * speech recognition the button is not shown, and typing is as it was. Nothing is heard before a press.
 */
export const behaviour: Behaviour = {
  name: 'dictate',
  attach(context) {
    const { element } = context;
    const view = element.ownerDocument.defaultView as unknown as Record<string, unknown> | null;
    const Made = (view?.['SpeechRecognition'] ?? view?.['webkitSpeechRecognition']) as (new () => Recognition) | undefined;
    let fieldId: unknown;
    let running: Recognition | undefined;
    let wrote: HTMLInputElement | HTMLTextAreaElement | undefined;

    const field = (): HTMLInputElement | HTMLTextAreaElement | undefined => {
      const part = partAt(element, fieldId);
      const control = part === null ? undefined : context.controlOf(part);
      if (!(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement)) return undefined;
      // What is said into a secret field would be raised in `heard` and kept by the page, so none is taken.
      if (isSecretControl(control)) return undefined;
      return control.readOnly || control.disabled || control.getAttribute('aria-disabled') === 'true' ? undefined : control;
    };
    const mark = (): void => setAttr(context.control(), 'aria-pressed', String(running !== undefined));
    const ended = (): void => {
      if (running === undefined) return;
      running = undefined;
      mark();
      context.raise('listening', { listening: false });
      // The field hears this as it hears a person finishing typing, and raises its own `change`.
      wrote?.dispatchEvent(new Event('change', { bubbles: true }));
      wrote = undefined;
    };
    const start = (): void => {
      const to = field();
      if (to === undefined || Made === undefined) return;
      const speech = new Made();
      speech.lang = element.closest('[lang]')?.getAttribute('lang') ?? '';
      speech.continuous = true;
      speech.interimResults = false;
      speech.onresult = event => {
        for (let at = event.resultIndex; at < event.results.length; at += 1) {
          const result = event.results[at];
          const words = result?.isFinal === true ? (result[0]?.transcript ?? '') : '';
          if (words.trim() === '' || field() !== to) continue;
          const caret = to.selectionStart ?? to.value.length;
          to.setRangeText(spaced(to.value.slice(0, caret), words), caret, to.selectionEnd ?? caret, 'end');
          to.dispatchEvent(new Event('input', { bubbles: true }));
          wrote = to;
          context.raise('heard', { words: words.trim() });
        }
      };
      speech.onerror = event => {
        if (event.error !== 'aborted' && event.error !== 'no-speech') context.raise('failed', {});
      };
      speech.onend = ended;
      try {
        speech.start();
      } catch {
        context.raise('failed', {});
        return;
      }
      running = speech;
      mark();
      context.raise('listening', { listening: true });
    };
    const onPress = (): void => {
      if (context.control().getAttribute('aria-disabled') === 'true') return;
      if (running === undefined) start();
      else running.stop();
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || running === undefined) return;
      event.preventDefault();
      running.stop();
    };
    if (Made === undefined) element.hidden = true;
    else {
      element.addEventListener('click', onPress);
      element.addEventListener('keydown', onKey);
    }
    return {
      update(reads) {
        fieldId = reads['field'];
        if (Made !== undefined) mark();
      },
      detach() {
        element.removeEventListener('click', onPress);
        element.removeEventListener('keydown', onKey);
        running?.abort();
        running = undefined;
      },
    };
  },
};
