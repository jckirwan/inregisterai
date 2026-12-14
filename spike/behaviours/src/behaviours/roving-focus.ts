import card from '../../cards/roving-focus.json' with { type: 'json' };
import { controlOf, itemsOf, type Behaviour, type BehaviourCard } from '../behaviour.ts';

export const rovingFocus: Behaviour = {
  card: card as BehaviourCard,
  attach({ element, emit }) {
    let current = 1;

    const apply = (): void => {
      itemsOf(element).forEach((item, index) => {
        const control = controlOf(item);
        if (control !== undefined) control.tabIndex = index === current - 1 ? 0 : -1;
      });
    };

    const onKey = (event: KeyboardEvent): void => {
      const items = itemsOf(element);
      if (items.length === 0) return;
      // Only keys pressed on one of the controls, not in what a control holds.
      const from = items.findIndex(item => controlOf(item) === event.target);
      if (from < 0) return;
      const backwards = (element.closest('[dir]')?.getAttribute('dir') ?? document.documentElement.dir) === 'rtl';
      const last = items.length - 1;
      const places: Readonly<Record<string, number>> = { ArrowRight: from + (backwards ? -1 : 1), ArrowLeft: from + (backwards ? 1 : -1), Home: 0, End: last };
      const wanted = places[event.key];
      if (wanted === undefined) return;
      event.preventDefault();
      const next = wanted < 0 ? last : wanted > last ? 0 : wanted;
      emit('move', { index: next + 1 });
      // The composition may have followed (then `update` already ran); if not, the behaviour still moves its own stop.
      current = next + 1;
      apply();
      controlOf(items[next] as HTMLElement)?.focus();
    };
    element.addEventListener('keydown', onKey);

    return {
      update(reads) {
        const place = Number(reads['current']);
        current = Number.isFinite(place) && place >= 1 ? Math.round(place) : 1;
        apply();
      },
      detach() {
        element.removeEventListener('keydown', onKey);
      },
    };
  },
};
