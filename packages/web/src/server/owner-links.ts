import { ownValue } from '../own.ts';
import type { Plan } from '@inregister/definition/plan';

const escape = (text: string): string => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

/**
 * The tags a page's head carries so the browser downloads, at no cost to the first paint, the code of the owners the
 * page warms. `modulepreload` fetches a module and its imports and runs nothing, so the owner is still not active.
 * Only an owner that has code and an address gets one. An empty text for a page that warms nothing.
 * `addresses` is the generated `chunks`: each owner's code address.
 */
export function ownerHeadTags(plan: Plan | undefined, addresses: Readonly<Record<string, string>>, page: string): string {
  const warms = ownValue(plan?.pages, page)?.warms ?? [];
  const tags: string[] = [];
  for (const owner of warms) {
    const address = Object.hasOwn(addresses, owner) ? addresses[owner] : undefined;
    if (address === undefined || ownValue(plan?.owners, owner)?.hasCode !== true || plan?.always.includes(owner) === true) continue;
    tags.push(`<link rel="modulepreload" href="${escape(address)}">`);
  }
  return tags.join('\n');
}
