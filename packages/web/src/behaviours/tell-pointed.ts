import type { Behaviour } from './behaviour.ts';

/**
 * `tell-pointed`: raises `point` with the value of the choice under the pointer or in focus, such as one star of a rating, so
 * the composition can say a note for it. A hover and keyboard focus are told alike. The pointer leaving falls back to the
 * choice in focus, and with neither the value is empty.
 */
export const behaviour: Behaviour = {
  name: 'tell-pointed',
  attach(context) {
    const { element } = context;
    let pointed = '';
    let focused = '';
    let told = '';
    const valueAt = (target: EventTarget | null): string => {
      if (!(target instanceof Element) || !element.contains(target)) return '';
      // A press on a choice's words lands on its label, which holds the control with the value.
      const held = target.closest('[value]') ?? target.closest('label')?.querySelector('[value]');
      return held !== undefined && held !== null && element.contains(held) ? (held.getAttribute('value') ?? '') : '';
    };
    const tell = (): void => {
      const value = pointed || focused;
      if (value === told) return;
      told = value;
      context.raise('point', { value });
    };
    const heard = {
      pointerover: (event: Event) => {
        pointed = valueAt(event.target);
        tell();
      },
      pointerout: (event: Event) => {
        pointed = valueAt((event as PointerEvent).relatedTarget);
        tell();
      },
      focusin: (event: Event) => {
        focused = valueAt(event.target);
        tell();
      },
      focusout: (event: Event) => {
        focused = valueAt((event as FocusEvent).relatedTarget);
        tell();
      },
    };
    for (const [name, one] of Object.entries(heard)) element.addEventListener(name, one);
    return {
      update() {},
      detach() {
        for (const [name, one] of Object.entries(heard)) element.removeEventListener(name, one);
      },
    };
  },
};
