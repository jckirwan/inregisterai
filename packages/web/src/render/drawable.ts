import type { WebDefinition } from '../definition.ts';

/**
 * Why a definition from outside (a registry, storage) cannot be drawn, in one plain sentence, or `undefined` when it can.
 * A site asks this before it swaps to one, so a bad definition never reaches a page: it checks the parts a drawing reads
 * are there, and that every block or composition a card uses has a card in the shared list.
 */
export function whyNotDrawable(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return 'the definition is not an object';
  const source = value as Partial<WebDefinition>;
  for (const part of ['manifest', 'entries', 'words', 'content', 'contract'] as const) {
    const held = source[part];
    if (typeof held !== 'object' || held === null) return `the definition has no "${part}"`;
  }
  const entries = source.entries as WebDefinition['entries'];
  const missing = new Set<string>();
  for (const card of Object.values(entries)) {
    // Only the nodes of the composition tree: a `use` elsewhere (a behaviour's, say) names something other than a card.
    const visit = (nodes: unknown): void => {
      if (!Array.isArray(nodes)) return;
      for (const node of nodes as Array<{ use?: unknown; slots?: Record<string, unknown>; otherwise?: unknown }>) {
        if (typeof node !== 'object' || node === null) continue;
        if (typeof node.use === 'string' && entries[node.use] === undefined) missing.add(node.use);
        for (const list of Object.values(node.slots ?? {})) visit(list);
        visit(node.otherwise);
      }
    };
    visit(card?.composition);
  }
  if (missing.size === 0) return undefined;
  const named = [...missing].slice(0, 5).map(name => `"${name}"`).join(', ');
  return `the shared list has no entry named ${named}${missing.size > 5 ? ` and ${missing.size - 5} more` : ''}`;
}
