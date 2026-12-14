import card from '../../cards/select-one.json' with { type: 'json' };
import { nextId } from '../../../../packages/web/src/blocks/ids.ts';
import { controlOf, itemsOf, type Behaviour, type BehaviourCard } from '../behaviour.ts';

const idOf = (element: HTMLElement, start: string): string => {
  if (element.id === '') element.id = nextId(start);
  return element.id;
};

export const selectOne: Behaviour = {
  card: card as BehaviourCard,
  attach({ element, emit }) {
    // A press on one of the controls chooses it. `press` is what every pressed atom raises.
    const onPress = (event: Event): void => {
      const index = itemsOf(element).findIndex(item => event.target instanceof Node && item.contains(event.target));
      if (index >= 0) emit('select', { index: index + 1 });
    };
    element.addEventListener('press', onPress);

    return {
      update(reads) {
        const selected = Math.max(1, Math.round(Number(reads['selected']) || 1));
        const panels = Array.isArray(reads['panels']) ? (reads['panels'] as HTMLElement[]) : [];
        element.setAttribute('role', 'tablist');
        const label = typeof reads['label'] === 'string' ? reads['label'] : '';
        if (label === '') element.removeAttribute('aria-label');
        else element.setAttribute('aria-label', label);
        const items = itemsOf(element);
        items.forEach((item, index) => {
          const control = controlOf(item);
          const panel = panels[index];
          if (control === undefined) return;
          control.setAttribute('role', 'tab');
          control.setAttribute('aria-selected', String(index === selected - 1));
          const tabId = idOf(control, 'ir-x-tab');
          if (panel !== undefined) {
            control.setAttribute('aria-controls', idOf(panel, 'ir-x-tab-panel'));
            panel.setAttribute('aria-labelledby', tabId);
          }
        });
        panels.forEach((panel, index) => {
          panel.setAttribute('role', 'tabpanel');
          panel.tabIndex = 0;
          panel.hidden = index !== selected - 1;
        });
      },
      detach() {
        element.removeEventListener('press', onPress);
      },
    };
  },
};
