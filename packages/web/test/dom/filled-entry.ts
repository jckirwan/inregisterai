/** The page `filled.test.ts` loads in Chromium: a section and labels filled with the action colour, drawn by the blocks. */
import { defineBlocks } from '../../src/index.ts';

defineBlocks();

const block = (tag: string, attributes: Readonly<Record<string, string>> = {}, children: readonly Element[] = [], slot?: string): HTMLElement => {
  const element = document.createElement(`ir-${tag}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (slot !== undefined) element.dataset.irSlot = slot;
  element.append(...children);
  return element;
};
const named = (id: string, element: HTMLElement): HTMLElement => {
  element.id = id;
  return element;
};

document.body.append(
  named(
    'filled',
    block('stack', { wash: 'action' }, [
      block('heading', { text: 'Ready' }),
      block('text', { text: 'Quiet', tone: 'muted' }),
      block('link', { label: 'Read', to: '/read' }),
      block('button', { label: 'Start' }),
    ]),
  ),
  // A picture card: the picture first, and over the whole of it a scrim with its words at the bottom (0107).
  named(
    'over',
    block('layer', {}, [
      Object.assign(document.createElement('div'), { id: 'picture', style: 'height:240px;background:#fff' }),
      named(
        'scrim',
        block('stack', { wash: 'scrim', push: 'last-down', padding: '4' }, [
          block('stack', {}, [block('heading', { text: 'Harbour' }), block('text', { text: 'Quiet', tone: 'muted' }), block('link', { label: 'Read', to: '/read' }), block('icon', { name: 'check' })]),
        ]),
      ),
    ]),
  ),
  named('badge', block('badge', { label: 'New', wash: 'action' })),
  named('tag', block('tag', { label: 'New', wash: 'action' })),
  named('toggle', block('toggle-button', { label: 'Bold', wash: 'action' })),
);
document.body.dataset.ready = 'true';
