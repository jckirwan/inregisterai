import { ownValue } from './own.ts';
import { parseScreenSteps } from './responsive.ts';
import type { Schema } from './types.ts';

/** Is this shape a file, or a list of files (0158)? */
export const isFileShape = (schema: Schema | undefined): boolean => schema?.type === 'file' || (schema?.type === 'array' && schema.items?.type === 'file');

/** The fields of a call's `takes` that are files. They are sent beside the rest of its input, never in its JSON (0158). */
export const fileFields = (takes: Schema | undefined): string[] => Object.entries(takes?.properties ?? {}).flatMap(([field, schema]) => (isFileShape(schema) ? [field] : []));

/** Is this a file? A `File` is a `Blob`, and so is what a page makes itself, such as a cropped picture. */
export const isFile = (value: unknown): value is Blob => typeof Blob === 'function' && value instanceof Blob;

function typeOf(value: unknown): string {
  if (isFile(value)) return 'file';
  if (Array.isArray(value)) return 'array';
  if (value === null) return 'null';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
}

/** Checks a value against a schema. Returns a list of problems, empty when it fits. */
export function validate(value: unknown, schema: Schema, path = ''): string[] {
  const at = path === '' ? 'value' : path;
  const problems: string[] = [];
  if (schema.enum !== undefined && schema.responsive === true && typeof value === 'string' && /\s/.test(value.trim())) {
    // A step per screen, such as "5 lg:6": every part is a step of the scale (0040).
    const read = parseScreenSteps(value, schema.enum);
    // A scale's steps, or the values of a fixed list such as where things sit (0102).
    const example = schema.scale === undefined ? `such as "${String(schema.enum[1])} lg:${String(schema.enum[0])}"` : 'such as "5 lg:6"';
    const one = schema.scale === undefined ? `one of ${schema.enum.map(v => JSON.stringify(v)).join(', ')}, or one and then one` : 'a step, or a step and then a step';
    if ('problem' in read) problems.push(`${at} must be ${one} at each screen size ${example}, but ${read.problem}`);
    return problems;
  }
  if (schema.enum !== undefined) {
    if (!schema.enum.includes(value as string | number | boolean)) {
      problems.push(`${at} must be one of ${schema.enum.map(v => JSON.stringify(v)).join(', ')}, but is ${JSON.stringify(value)}`);
    }
    return problems;
  }
  if (schema.type === undefined) return problems;
  const actual = typeOf(value);
  const fits = actual === schema.type || (schema.type === 'number' && actual === 'integer');
  if (!fits) {
    problems.push(`${at} must be ${schema.type}, but is ${actual}`);
    return problems;
  }
  if (schema.type === 'object') {
    const record = value as Record<string, unknown>;
    const properties = schema.properties ?? {};
    // Only the object's own fields, and only fields the shape itself names: never `constructor` or `toString`, which every object has.
    for (const key of schema.required ?? []) {
      if (!Object.hasOwn(record, key)) problems.push(`${at} is missing "${key}"`);
    }
    for (const [key, inner] of Object.entries(record)) {
      const propertySchema = (Object.hasOwn(properties, key) ? properties[key] : undefined) ?? schema.values;
      if (propertySchema === undefined) {
        problems.push(`${at} has "${key}", which is not allowed here`);
        continue;
      }
      problems.push(...validate(inner, propertySchema, path === '' ? key : `${path}.${key}`));
    }
  }
  if (schema.type === 'array' && schema.items !== undefined) {
    const items = schema.items;
    (value as unknown[]).forEach((item, index) => {
      problems.push(...validate(item, items, `${at}[${index}]`));
    });
  }
  return problems;
}

/**
 * Does data shaped like `given` satisfy something that expects `wanted`?
 *
 * Used to compare what a call returns with what a block expects,
 * and what the frontend's contract says with what the backend says.
 */
export function provides(given: Schema, wanted: Schema, path = ''): string[] {
  const at = path === '' ? 'it' : `"${path}"`;
  const problems: string[] = [];
  if (wanted.enum !== undefined) {
    if (given.enum === undefined) {
      problems.push(`${at} should be one of a fixed set of values, but can be any ${given.type ?? 'value'}`);
      return problems;
    }
    // A setting that may change with the screen takes a value for each size too, such as "down md:along" (0102).
    const extra = given.enum.filter(v => !wanted.enum?.includes(v) && (wanted.responsive !== true || validate(v, wanted).length > 0));
    if (extra.length > 0) problems.push(`${at} can be ${extra.map(v => JSON.stringify(v)).join(', ')}, which is not expected`);
    return problems;
  }
  if (wanted.type === undefined) return problems;
  const givenType = given.type ?? (given.enum !== undefined ? typeof given.enum[0] : undefined);
  // A setting that is an object and reads its JSON text too may be handed the text.
  if (wanted.format === 'json' && givenType === 'string') return problems;
  const fits = givenType === wanted.type || (wanted.type === 'number' && givenType === 'integer');
  if (!fits) {
    problems.push(`${at} should be ${wanted.type}, but is ${givenType ?? 'not described'}`);
    return problems;
  }
  if (wanted.type === 'object') {
    const givenProps = given.properties ?? {};
    const givenRequired = new Set(given.required ?? []);
    for (const [key, wantedProp] of Object.entries(wanted.properties ?? {})) {
      const needed = (wanted.required ?? []).includes(key);
      const givenProp = ownValue(givenProps, key);
      const inner = path === '' ? key : `${path}.${key}`;
      if (givenProp === undefined) {
        if (needed) problems.push(`"${inner}" is needed, but is not there`);
        continue;
      }
      if (needed && !givenRequired.has(key)) problems.push(`"${inner}" is needed, but is not always there`);
      problems.push(...provides(givenProp, wantedProp, inner));
    }
  }
  if (wanted.type === 'object' && wanted.values !== undefined) {
    const named = new Set(Object.keys(wanted.properties ?? {}));
    for (const [key, givenProp] of Object.entries(given.properties ?? {})) {
      if (!named.has(key)) problems.push(...provides(givenProp, wanted.values, path === '' ? key : `${path}.${key}`));
    }
    if (given.values !== undefined) problems.push(...provides(given.values, wanted.values, path === '' ? '[key]' : `${path}.[key]`));
  }
  if (wanted.type === 'array' && wanted.items !== undefined) {
    problems.push(...provides(given.items ?? {}, wanted.items, path === '' ? '[]' : `${path}[]`));
  }
  return problems;
}

/** Follows a dotted path into a schema. `length` on a list is a whole number. */
export function schemaAt(schema: Schema | undefined, segments: readonly string[]): Schema | undefined {
  let current: Schema | undefined = schema;
  for (const segment of segments) {
    if (current === undefined) return undefined;
    if (current.type === 'array') {
      if (segment !== 'length') return undefined;
      current = { type: 'integer' };
      continue;
    }
    if (current.type !== 'object') return undefined;
    current = ownValue(current.properties, segment) ?? current.values;
  }
  return current;
}

/** Writes a schema as a TypeScript type. */
export function toTypeScript(schema: Schema | undefined, indent = ''): string {
  if (schema === undefined) return 'unknown';
  if (schema.enum !== undefined) return schema.enum.map(v => JSON.stringify(v)).join(' | ');
  switch (schema.type) {
    case 'string':
      return 'string';
    case 'number':
    case 'integer':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'file':
      return 'Blob';
    case 'array':
      return `readonly (${toTypeScript(schema.items, indent)})[]`;
    case 'object': {
      const required = new Set(schema.required ?? []);
      const inner = `${indent}  `;
      const lines = Object.entries(schema.properties ?? {}).map(
        ([key, value]) => `${inner}readonly ${JSON.stringify(key)}${required.has(key) ? '' : '?'}: ${toTypeScript(value, inner)};`,
      );
      const fields = lines.length === 0 ? undefined : `{\n${lines.join('\n')}\n${indent}}`;
      if (schema.values !== undefined) {
        const map = `Readonly<Record<string, ${toTypeScript(schema.values, indent)}>>`;
        return fields === undefined ? map : `${fields} & ${map}`;
      }
      return fields ?? 'Record<string, never>';
    }
    default:
      return 'unknown';
  }
}
