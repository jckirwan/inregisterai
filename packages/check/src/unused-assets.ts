import { relative } from 'node:path';
import { borderImage, brandIconSet, firstFamily, resolveToken, iconUses, imageUses, splitIconName } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { warning, problemList } from './problem.ts';
import type { Problem } from './problem.ts';

/**
 * Assets nothing uses (#84). An asset that stays after the last use goes is weight every site may download and every
 * person must read past, so the check says so, and `register` can take it out.
 *
 * IR830 (warning) a registered font, icon set or image that nothing uses
 * IR831 (warning) a stored file that no font face and no image names
 *
 * Assets from a released library are left alone: the definition did not register them, so it cannot remove them.
 */
export function checkUnusedAssets(definition: Definition): Problem[] {
  const out = problemList();
  const locked = new Set(definition.lockedAssets ?? []);
  const own = (file: string | undefined): boolean => file !== undefined && !file.startsWith('..');

  const families = new Set<string>();
  for (const tokens of [definition.sharedTokens, ...Object.values(definition.brands), ...Object.values(definition.sides ?? {}).flatMap(side => Object.values(side))]) {
    for (const [name, value] of Object.entries(tokens)) {
      if (!name.startsWith('--font-')) continue;
      const family = firstFamily(value);
      if (family !== undefined) families.add(family);
    }
  }
  for (const [name, font] of Object.entries(definition.fonts)) {
    if (!own(font.file) || locked.has(name) || families.has(font.family)) continue;
    out.push(warning('IR830', `The font "${name}" (${font.family}) is registered, but no brand draws in it.`, font.file ?? `assets/${name}.json`, `Remove it with register, "remove": { "assets": ["${name}"] }, or put "${font.family}" first in a brand's --font-* setting.`));
  }

  const sets = new Set(Object.keys(definition.brands).map(id => brandIconSet(definition, id)));
  for (const use of iconUses(definition)) {
    const set = use.name === undefined ? undefined : splitIconName(use.name).set;
    if (set !== undefined) sets.add(set);
  }
  for (const [name, set] of Object.entries(definition.iconSets)) {
    if (!own(set.file) || locked.has(name) || name === definition.baseIconSet || sets.has(name)) continue;
    out.push(warning('IR830', `The icon set "${name}" is registered, but no brand picks it and no icon is pinned to it.`, set.file ?? `assets/${name}.json`, `Remove it with register, "remove": { "assets": ["${name}"] }, or pick it in a brand with "--icon-set: ${name};".`));
  }

  const pictures = new Set(imageUses(definition).flatMap(use => (use.name === undefined ? [] : [use.name])));
  // A brand's card border names its picture (0129).
  for (const tokens of Object.values(definition.brands)) {
    const border = borderImage(resolveToken('--card-border-image', tokens, definition.sharedTokens) ?? '');
    if (border !== undefined) pictures.add(border.image);
  }
  for (const [name, image] of Object.entries(definition.images)) {
    if (!own(image.file) || locked.has(name) || pictures.has(name)) continue;
    out.push(warning('IR830', `The image "${name}" is registered, but no page or composite shows it.`, image.file ?? `assets/${name}.json`, `Remove it with register, "remove": { "assets": ["${name}"] }, or show it with the image block.`));
  }

  const named = new Set<string>();
  for (const font of Object.values(definition.fonts)) for (const face of font.faces ?? []) named.add(face.file);
  for (const image of Object.values(definition.images)) for (const variant of Object.values(image.variants ?? {})) named.add(variant.file);
  for (const [hash, stored] of Object.entries(definition.assetFiles)) {
    const where = relative(definition.root, stored.path);
    if (where.startsWith('..') || locked.has(hash) || named.has(hash)) continue;
    out.push(warning('IR831', `The stored file ${hash.slice(0, 12)} is named by no font face and no image.`, where, `Remove it with register, "remove": { "files": ["${hash}"] }, or name it in a font face or an image variant.`));
  }
  return out;
}
