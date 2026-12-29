/** Draws the library's side of the page the address names, into `#pane`. */
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { PAIRS } from '../pairs';

export type Pages = Readonly<Record<string, (words: Readonly<Record<string, string>>) => ReactNode>>;

export function draw(pages: Pages, around: (page: ReactNode) => ReactNode): void {
  const name = location.pathname.split('/').at(-1) ?? '';
  const page = pages[name];
  if (page === undefined) throw new Error(`The library's side of ${name} is not written.`);
  createRoot(document.getElementById('pane') as HTMLElement).render(around(page(PAIRS[name]?.words ?? {})));
}
