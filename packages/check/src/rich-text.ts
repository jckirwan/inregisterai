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
 * IR330 rich text has struck words, and the use gives no `strucklabel`, so a screen reader is not told (0210)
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
        if (node.use === 'rich-text') {
          if (node.text?.['newwindowlabel'] === undefined) checkUse(definition, card, node, here, inner, NEW_WINDOW, out);
          if (node.text?.['strucklabel'] === undefined) checkUse(definition, card, node, here, inner, STRUCK, out);
        }
        for (const [slot, children] of childLists(node)) visit(children, children === node.otherwise ? `${here}.otherwise` : `${here}.slots.${slot}`, inner);
      });
    };
    visit(card.composition ?? [], `${card.file}: composition`, {});
  }
  return out;
}

/** Every part of rich text: of each block, and of each cell of each table. */
function partsOf(value: unknown): { link?: unknown; opens?: unknown; strike?: unknown }[] {
  if (!Array.isArray(value)) return [];
  const listed = (found: unknown): unknown[] => (Array.isArray(found) ? found : []);
  return value.flatMap(block => {
    const { parts, table } = (block ?? {}) as { parts?: unknown; table?: { head?: unknown; rows?: unknown } | null };
    const cells = [...listed(table?.head), ...listed(table?.rows).flatMap(listed)];
    return [...listed(parts), ...cells.flatMap(listed)].map(part => (part ?? {}) as { link?: unknown; opens?: unknown; strike?: unknown });
  });
}

/** What rich text may hold that needs words of the use: what finds it, and what is said when the words are missing. */
interface Needed {
  readonly code: string;
  readonly found: (value: unknown) => boolean;
  readonly says: (name: string, where: string) => string;
  readonly fix: string;
}

const NEW_WINDOW: Needed = {
  code: 'IR224',
  found: value => partsOf(value).some(part => typeof part.link === 'string' && part.opens === 'new'),
  says: (name, where) => `"${name}" uses "rich-text" with a link that opens a new window${where}, and gives no "newwindowlabel", so nobody who cannot see it is told.`,
  fix: 'Give "rich-text" the word "newwindowlabel", such as { "$bind": "content.opensNewWindow" } or a shared word, or take "opens": "new" off the link.',
};

const STRUCK: Needed = {
  code: 'IR330',
  found: value => partsOf(value).some(part => part.strike === true),
  says: (name, where) => `"${name}" shows rich text with struck words${where}, and gives no "strucklabel", so nobody who cannot see the line is told.`,
  fix: 'Give it the word "strucklabel", such as "Removed", or take "strike" off the part.',
};

function checkUse(definition: Definition, card: Card, node: CompositionNode, where: string, loops: Readonly<Record<string, ContentPath>>, needed: Needed, out: Problem[]): void {
  const value: unknown = node.props?.['value'];
  const report = (found: string): void => {
    out.push(error(needed.code, needed.says(card.name, found), `${where}.text`, needed.fix));
  };
  if (!isBind(value)) {
    if (needed.found(value)) report('');
    return;
  }
  const from = contentPath(value.$bind, loops);
  if (isShaped(value) || from.path === undefined || !isPage(card) || card.content === undefined || card.content.handedIn === true) return;
  for (const language of definition.manifest.languages) {
    if (valuesAt(ownValue(ownValue(definition.content, card.content.key), language), from.path).some(found => needed.found(found.value))) {
      report(` in the "${language}" content`);
      return;
    }
  }
}
