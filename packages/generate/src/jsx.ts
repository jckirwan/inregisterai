import type { Definition, Schema } from '@inregister/definition';
import { GENERATED_NOTE } from './index.ts';

/** The TypeScript type of one setting, as the element's attribute takes it. */
function settingType(schema: Schema | undefined): string {
  if (schema === undefined) return 'string';
  if (schema.enum !== undefined && schema.enum.length > 0) {
    const one = schema.enum.map(value => JSON.stringify(String(value))).join(' | ');
    // One per screen, such as "center lg:start" or "5 lg:6" (0040, 0102): the check says which are right.
    return schema.responsive === true ? `${one} | \`\${string} \${string}\`` : one;
  }
  switch (schema.type) {
    // Blocks read a boolean setting as the words "true" and "false". React hands a custom element `true` as an empty attribute.
    case 'boolean':
      return "'true' | 'false'";
    case 'number':
    case 'integer':
      return 'number | `${number}`';
    default:
      return 'string';
  }
}

/** The TypeScript type of the data an event carries. */
function dataType(schema: Schema | undefined): string {
  if (schema === undefined) return 'unknown';
  if (schema.enum !== undefined && schema.enum.length > 0) return schema.enum.map(value => JSON.stringify(value)).join(' | ');
  switch (schema.type) {
    case 'string':
      return 'string';
    case 'number':
    case 'integer':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'array':
      return `${dataType(schema.items)}[]`;
    case 'object': {
      const required = new Set(schema.required ?? []);
      const fields = Object.entries(schema.properties ?? {}).map(([name, inner]) => `${key(name)}${required.has(name) ? '' : '?'}: ${dataType(inner)}`);
      return fields.length === 0 ? 'Record<string, unknown>' : `{ ${fields.join('; ')} }`;
    }
    default:
      return 'unknown';
  }
}

/** A name that is safe to write as a property: plain names bare, anything else quoted. */
const key = (name: string): string => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));

const doc = (text: string | undefined, indent: string): string[] =>
  text === undefined || text === '' ? [] : [`${indent}/** ${text.replace(/\*\//g, '* /').replace(/\s+/g, ' ')} */`];

/**
 * `web/jsx.d.ts`: types so every coded block's element, `<ir-button>` and the rest, type-checks in a React app.
 * It is worked out from the cards, so a block a company adds, or a setting a card gains, is typed with no more work.
 * Settings and words are attributes. A boolean setting is the string 'true' or 'false', because that is what a block reads.
 * An event is `on` plus its name, which is how React 19 listens to a custom element's own events.
 */
export function jsxTypes(definition: Definition): string {
  const cards = Object.values(definition.entries)
    .filter(card => card.kind === 'coded')
    .sort((a, b) => a.name.localeCompare(b.name));
  const lines: string[] = [
    `// ${GENERATED_NOTE}`,
    "import type { DetailedHTMLProps, HTMLAttributes } from 'react';",
    '',
    '/** What every block element takes besides its own settings: the usual HTML attributes. */',
    'type BlockElement<Own> = Own & Omit<DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>, keyof Own>;',
    '',
    'interface BlockElements {',
  ];
  for (const card of cards) {
    const own: string[] = [];
    const required = new Set(card.props?.required ?? []);
    for (const [name, schema] of Object.entries(card.props?.properties ?? {})) {
      own.push(...doc(schema.description, '    '), `    ${key(name)}${required.has(name) ? '' : '?'}: ${settingType(schema)};`);
    }
    for (const [name, slot] of Object.entries(card.text ?? {})) {
      own.push(...doc(slot.purpose, '    '), `    ${key(name)}${slot.required === false ? '?' : ''}: string;`);
    }
    for (const [name, shape] of Object.entries(card.events ?? {})) {
      own.push(`    ${key(`on${name}`)}?: (event: CustomEvent<${dataType(shape)}>) => void;`);
    }
    lines.push(...doc(card.purpose, '  '), `  ${JSON.stringify(`ir-${card.name}`)}: BlockElement<{`, ...own, '  }>;');
  }
  lines.push('}', '', "declare module 'react' {", '  namespace JSX {', '    interface IntrinsicElements extends BlockElements {}', '  }', '}', '', 'export {};', '');
  return lines.join('\n');
}
