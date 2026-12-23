import { ownValue } from './own.ts';
import type { Rename } from './types.ts';

type Json = unknown;
const isObject = (value: Json): value is Record<string, Json> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Rewrites old step names to steps in every placed block of a long-form card. A value that is not an old name is left alone. */
export function renameSteps<T>(card: T, renames: readonly Rename[]): T {
  const walk = (node: Json): Json => {
    if (Array.isArray(node)) return node.map(walk);
    if (!isObject(node)) return node;
    const copy: Record<string, Json> = Object.fromEntries(Object.entries(node).map(([key, inner]) => [key, walk(inner)]));
    if (typeof copy['use'] === 'string' && isObject(copy['props'])) {
      const props: Record<string, Json> = { ...copy['props'] };
      for (const rename of renames) {
        const value = ownValue(props, rename.setting);
        if (rename.block !== copy['use'] || value === undefined || typeof value === 'object' || !Object.hasOwn(rename.old, String(value))) continue;
        const now = ownValue(rename.old, String(value));
        if (rename.to !== undefined) delete props[rename.setting];
        else if (now !== null) props[rename.setting] = now;
        else delete props[rename.setting];
        if (rename.to !== undefined && now !== null && now !== undefined) props[rename.to] = now;
      }
      copy['props'] = props;
    }
    return copy;
  };
  return walk(card) as T;
}
