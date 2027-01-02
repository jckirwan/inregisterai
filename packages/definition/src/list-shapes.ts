/** What a list holds once a helper has gone over it, read from the shape of the list it was handed. */
import { ownValue } from './own.ts';
import type { Bind, Schema } from './types.ts';

/**
 * The shape given by the helpers that hand on the items of a list in groups, in levels, by day or one field at a time.
 * Undefined for any other helper, and where the list's own shape says too little.
 */
export function regroupedShape(bind: Bind, value: Schema | undefined): Schema | undefined {
  // `grouped` gives groups, each holding items of the list it was handed (0133), and a total of one field when it is asked for (0155).
  if (bind.via === 'grouped' && value?.type === 'array') {
    const summed = ownValue(bind.args ?? {}, 'total');
    const total = summed !== undefined && summed !== '';
    return { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, items: value, ...(total ? { total: { type: 'number' } } : {}) }, required: ['key', 'items', ...(total ? ['total'] : [])] } };
  }
  // `values` gives what one field holds across the list, each once. A field that is a list gives each of what is in it.
  if (bind.via === 'values' && value?.type === 'array' && value.items !== undefined) {
    const field = bind.args?.['field'];
    const held = typeof field === 'string' && field !== '' ? ownValue(value.items.properties ?? {}, field) : value.items;
    const item = held?.type === 'array' ? held.items : held;
    if (item !== undefined && (item.type !== undefined || item.enum !== undefined)) return { type: 'array', items: item };
  }
  // `by-day` and `grouped-levels` hand on the items they were given, with fields of their own, so each item is described.
  if (bind.via === 'by-day' || bind.via === 'grouped-levels') {
    const item = value?.items?.type === 'object' ? value.items : undefined;
    const added: Record<string, Schema> =
      bind.via === 'by-day' ? { key: { type: 'string' }, of: { type: 'string' }, day: { type: 'string' } } : { key: { type: 'string' }, level: { type: 'integer' }, label: { type: 'string' }, count: { type: 'integer' } };
    // A group's row has none of the item's own fields, so only what every row has is required of a grouped list.
    const required = bind.via === 'by-day' ? [...new Set([...(item?.required ?? []), ...Object.keys(added)])] : ['key', 'level', 'label'];
    return { type: 'array', items: { type: 'object', properties: { ...item?.properties, ...added }, required, ...(item?.values === undefined ? {} : { values: item.values }) } };
  }
  return undefined;
}

/**
 * The shape of a list after any of the product's helpers that hands its items on. `numbered` and `computed` give each item with
 * fields of their own, which take the place of an item's field of the same name. `keeps` says the helper keeps the shape.
 */
export function listShapeAfter(bind: Bind, value: Schema | undefined, keeps: boolean): Schema | undefined {
  if (bind.via === undefined || keeps) return value;
  if (bind.via === 'grid-rows') return bind.args?.['part'] === 'rows' ? value : undefined;
  const fields = value?.items?.properties;
  if (bind.via === 'numbered' && fields !== undefined) {
    const next = bind.args?.['next'];
    const following = typeof next === 'string' ? ownValue(fields, next) : undefined;
    return { type: 'array', items: { type: 'object', properties: { ...fields, place: { type: 'integer' }, odd: { type: 'boolean' }, last: { type: 'boolean' }, ...(following === undefined ? {} : { next: following }) } } };
  }
  if (bind.via === 'computed' && fields !== undefined) {
    const as = bind.args?.['as'];
    return { type: 'array', items: { type: 'object', properties: { ...fields, [typeof as === 'string' && as !== '' ? as : 'result']: { type: 'number' } } } };
  }
  return regroupedShape(bind, value);
}
