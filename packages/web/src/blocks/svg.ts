/** One part of a drawing, with its attributes. A colour is set with `paint`, since it is a brand setting read as `var(...)`. */
export function shape<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Readonly<Record<string, string | number>> = {}): SVGElementTagNameMap[K] {
  const made = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, String(value));
  return made;
}

export function paint<E extends SVGElement>(element: E, fill: string, stroke = ''): E {
  element.style.setProperty('fill', fill);
  if (stroke !== '') element.style.setProperty('stroke', stroke);
  return element;
}
