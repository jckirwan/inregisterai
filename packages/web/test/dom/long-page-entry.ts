/** The page `long-page.test.ts` loads in Chromium: the sample's longest page, drawn in steps or whole, as the test asks. */
import { defineBlocks } from '../../src/index.ts';
import { definition } from '../../src/definition.ts';
import { drawPage } from '../../src/render/render-page.ts';

defineBlocks();

const target = document.querySelector<HTMLElement>('#page')!;
const blocks = (): number => [...target.querySelectorAll('*')].filter(one => one.localName.startsWith('ir-')).length;
/** The elements and words, in order, without ids and other names made up as each is drawn. */
const shape = (): string => {
  const lines: string[] = [];
  const go = (node: Node, depth: number): void => {
    if (node instanceof Text) lines.push(' '.repeat(depth) + (node.textContent ?? ''));
    if (!(node instanceof Element)) return;
    lines.push(`${' '.repeat(depth)}<${node.localName} ${[...node.classList].sort().join(' ')}>`);
    for (const child of node.childNodes) go(child, depth + 1);
  };
  go(target, 0);
  return lines.join('\n');
};
Object.assign(window, {
  shape,
  draw: (inSteps: boolean) => {
    drawPage(target, { page: 'how-it-works-page', definition });
    drawPage(target, { page: 'atoms-page', definition, inSteps });
    return { blocks: blocks(), height: document.documentElement.scrollHeight, drawing: target.hasAttribute('data-ir-drawing') };
  },
  other: () => void drawPage(target, { page: 'how-it-works-page', definition }),
  ready: true,
});
