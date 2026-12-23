import { childLists, isBind, isPage, isShaped, ownValue } from '@inregister/definition';
import type { CompositionNode, Definition } from '@inregister/definition';
import { contentPath, valuesAt } from './pictures.ts';
import type { ContentPath } from './pictures.ts';
import { error, problemList } from './problem.ts';
import type { Problem } from './problem.ts';
import { allCards } from './walk.ts';
import type { Card } from './walk.ts';

/**
 * A link inside rich text may open a new window (#352). As on every link (0048), a person who cannot see it open must be
 * told, so the use gives the `newwindowlabel` words. The check reads the links it can see: those typed into the page and
 * those in content files. Content handed in while the app runs, and a call's answer, arrive only then: there the block
 * opens a link with no words in the same window.
 *
 * IR224 a rich text link opens a new window, and the use gives no `newwindowlabel`
 */
export function checkRichText(definition: Definition): Problem[] {
  const out = problemList();
  for (const card of allCards(definition)) {
    const visit = (nodes: readonly CompositionNode[], where: string, loops: Readonly<Record<string, ContentPath>>): void => {
      nodes.forEach((node, index) => {
        const here = `${where}[${index}]`;
        let inner = loops;
        if (isBind(node.each) && typeof node.as === 'string') {
          const list = contentPath(node.each.$bind, loops);
          inner = { ...loops, [node.as]: isShaped(node.each) || list.head !== 'content' ? undefined : { head: 'content', path: list.path === undefined ? undefined : [...list.path, '[]'] } };
        }
        if (node.use === 'rich-text' && node.text?.['newwindowlabel'] === undefined) checkUse(definition, card, node, here, inner, out);
        for (const [slot, children] of childLists(node)) visit(children, children === node.otherwise ? `${here}.otherwise` : `${here}.slots.${slot}`, inner);
      });
    };
    visit(card.composition ?? [], `${card.file}: composition`, {});
  }
  return out;
}

/** Whether rich text holds a link that opens a new window. */
function opensNew(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  return value.some(block => {
    const parts = (block as { parts?: unknown } | null)?.parts;
    return Array.isArray(parts) && parts.some(part => {
      const { link, opens } = (part ?? {}) as { link?: unknown; opens?: unknown };
      return typeof link === 'string' && opens === 'new';
    });
  });
}

function checkUse(definition: Definition, card: Card, node: CompositionNode, where: string, loops: Readonly<Record<string, ContentPath>>, out: Problem[]): void {
  const value: unknown = node.props?.['value'];
  const at = `${where}.text`;
  const fix = 'Give "rich-text" the word "newwindowlabel", such as { "$bind": "content.opensNewWindow" } or a shared word, or take "opens": "new" off the link.';
  const report = (found: string): void => {
    out.push(error('IR224', `"${card.name}" uses "rich-text" with a link that opens a new window${found}, and gives no "newwindowlabel", so nobody who cannot see it is told.`, at, fix));
  };
  if (!isBind(value)) {
    if (opensNew(value)) report('');
    return;
  }
  const from = contentPath(value.$bind, loops);
  if (isShaped(value) || from.path === undefined || !isPage(card) || card.content === undefined || card.content.handedIn === true) return;
  for (const language of definition.manifest.languages) {
    if (valuesAt(ownValue(ownValue(definition.content, card.content.key), language), from.path).some(found => opensNew(found.value))) {
      report(` in the "${language}" content`);
      return;
    }
  }
}
