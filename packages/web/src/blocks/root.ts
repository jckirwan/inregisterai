/**
 * The tree a node is drawn in: the document, or the shadow root of a part (record 0051). Ids, and the element that has focus,
 * are looked up in it, never in the document alone: inside a shadow-root part the document sees only the part's host.
 */
export function rootOf(node: Node): Document | ShadowRoot {
  const root = node.getRootNode();
  // A document or a shadow root has both. A node not on the page has neither, and falls back to its document.
  if ('getElementById' in root && 'activeElement' in root) return root as Document | ShadowRoot;
  return node.ownerDocument ?? document;
}

/** The element that has focus in the tree a node is drawn in. */
export function focusedIn(node: Node): Element | null {
  return rootOf(node).activeElement;
}

/**
 * Whether an event was made in an element, or in a part it holds. For what listens on the document: the target it sees is the host
 * of the part the event was made in, so the event's own path is read. Ask while the event is being heard; after that it has none.
 */
export function madeIn(event: Event, element: Element | null | undefined): boolean {
  return element !== null && element !== undefined && event.composedPath().includes(element);
}

/** Whether focus is in an element, or in a part it holds, whose host then counts as the element with focus. */
export function holdsFocus(element: Element): boolean {
  return element.contains(focusedIn(element));
}
