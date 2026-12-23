/** A tool has find, get and register. So whatever `find` can name, `get` must give, or the tool is led to a closed door (0004). */
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test';
import { join } from 'node:path';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { mcpServer } from '../src/mcp.ts';
import { Registry } from '../src/registry.ts';

setDefaultTimeout(60_000);
const registry = new Registry(join(import.meta.dir, '..', '..', '..', 'definition'));
const { definition } = registry;
const client = new Client({ name: 'find-then-get-test', version: '0.0.0' });
beforeAll(async () => {
  const [near, far] = InMemoryTransport.createLinkedPair();
  await mcpServer(registry, '0.0.0').connect(far);
  await client.connect(near);
});
afterAll(() => client.close());
const call = async (tool: string, args: Record<string, unknown>): Promise<{ text: string; isError: boolean }> => {
  const answer = await client.callTool({ name: tool, arguments: args });
  return { text: answer.content.map(part => (part.type === 'text' ? part.text : '')).join('\n'), isError: answer.isError === true };
};
/** The names an answer of `find` gives: `name  (level, kind)`, `- name: ...` or `- name (note): ...`, and `"name" is left out`. */
const namesIn = (said: string): string[] => [...said.matchAll(/^(?:([a-z][\w.-]*) {2}\(|- ([a-z][\w.-]*)(?: \([^)]*\))?:|"([^"]+)" is left out)/gm)].map(match => match[1] ?? match[2] ?? match[3] ?? '');

test('get gives every name find can return, of every kind', async () => {
  const kinds = {
    entries: Object.keys(definition.entries),
    behaviours: Object.keys(definition.behaviours ?? {}),
    formatters: Object.keys(definition.formatters ?? {}),
    variants: Object.keys(definition.variants ?? {}),
    helpers: Object.keys(definition.helpers),
    recipes: registry.recipes.map(recipe => recipe.name),
    codeRecipes: registry.codeRecipes.map(recipe => recipe.name),
    leftOut: definition.leftOut.map(item => item.name),
  };
  // Every name is searched for, so a kind `find` learns to name later is held to the same.
  const found = new Set<string>();
  for (const name of new Set(Object.values(kinds).flat())) for (const one of namesIn((await call('find', { query: name })).text)) found.add(one);
  for (const [kind, names] of Object.entries(kinds)) expect([kind, names.filter(name => !found.has(name))]).toEqual([kind, []]);
  const refused: string[] = [];
  for (const name of found) {
    const { text, isError } = await call('get', { names: [name] });
    if (isError || text.startsWith('There is no ')) refused.push(name);
  }
  expect(refused).toEqual([]);
});

test('a behaviour comes with what it reads and raises, what it needs beside it, and one use that is really made', async () => {
  for (const card of Object.values(definition.behaviours ?? {})) {
    const { text } = await call('get', { names: [card.name] });
    for (const part of [...Object.keys(card.reads), ...Object.keys(card.raises ?? {}), ...(card.needs ?? []).map(need => need.why)]) expect(text).toContain(JSON.stringify(part));
    const use = JSON.parse(text.split('One use: ')[1]?.split('\n')[0] ?? '{}') as Record<string, { behaviours: unknown[] }>;
    const [[atom, body]] = Object.entries(use) as [[string, { behaviours: unknown[] }]];
    expect(definition.entries[atom]?.level).toBe('atom');
    expect(JSON.stringify(body.behaviours)).toContain(`"${card.name}"`);
  }
  expect((await call('get', { names: ['trap-focus'] })).text).toContain('"active"');
});

test('a formatter comes with its cases and a use, also where an atom has its name, and a left-out name with what to use', async () => {
  expect((await call('get', { names: ['money'] })).text).toContain('One use: {"text":{"text":{"@item.value as money":{"currency":"NZD"}}}}');
  const { text } = await call('get', { names: ['list'] });
  expect(text).toContain('(atoms/list.json)');
  expect(text).toContain('list (formatters.json: list)');
  const { text: gone } = await call('get', { names: ['hover-card'] });
  expect(gone).toContain('left out on purpose');
  expect(gone).toContain('popover');
});

test('a helper comes with its shapes and worked cases', async () => {
  const { text } = await call('get', { names: ['sorted'] });
  for (const part of ['"takes"', '"returns"', '"cases"']) expect(text).toContain(part);
});
