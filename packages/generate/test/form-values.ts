/** Values an editor could make with a form that `generate` wrote for WordPress. */
export interface Field { name: string; label: string; required: boolean; control: string; options?: unknown[]; from?: string; fields?: Field[]; item?: Field; size?: boolean }

/** Every required field filled in, and the optional ones too when `all`. `lists` is `blocks.json`, for a field that picks from it. */
export const filled = (lists: object, fields: readonly Field[], all: boolean): Record<string, unknown> => Object.fromEntries(fields.filter(field => all || field.required).map(field => [field.name, valueOf(lists, field, all)]));

function valueOf(lists: object, field: Field, all: boolean): unknown {
  switch (field.control) {
    case 'number': return 1;
    case 'switch': return true;
    case 'choice': return field.options?.[0] ?? (lists as Record<string, string[]>)[field.from ?? '']?.[0] ?? '';
    case 'picture': return { src: 'https://pictures.example.com/a.png', alt: 'A', ...(field.size === true ? { width: 1, height: 1 } : {}) };
    case 'group': return filled(lists, field.fields ?? [], all);
    case 'rows': return [filled(lists, field.fields ?? [], all)];
    case 'list': return [valueOf(lists, field.item as Field, all)];
    // Where a link goes, on a card that takes it as words.
    default: return field.name === 'to' ? '#a' : 'a';
  }
}
