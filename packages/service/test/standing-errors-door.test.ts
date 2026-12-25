import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { Registry } from '../src/registry.ts';

/** A change is refused for the errors it adds. Those its cards had already, from a file changed by hand, are said and not passed over (#375). */
const ROOT = join(import.meta.dir, '..', '..', '..');
const card = (size: unknown, purpose = 'A card somebody changed by hand.') => ({ name: 'by-hand', level: 'block', kind: 'composition', purpose, composition: [{ spacer: { size } }] });
let tmp = '';
let root = '';
const file = (): string => join(root, 'compositions', 'by-hand.json');

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'inregister-standing-'));
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  root = join(tmp, 'definition');
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('errors that were there before a change', () => {
  test('are said when the change writes the card they are in, and only then', () => {
    writeFileSync(file(), JSON.stringify(card('8')));
    const registry = new Registry(root);
    const other = registry.register({ cards: [{ ...card(8), name: 'another' }] } as never);
    expect([other.accepted, other.standing]).toEqual([true, undefined]);
    const same = registry.register({ cards: [card('8', 'The same mistake, with other words.')] } as never);
    expect(same.accepted).toBe(true);
    expect(same.standing?.map(problem => [problem.code, problem.where])).toEqual([['IR105', 'compositions/by-hand.json: composition[0].props.size']]);
    const right = registry.register({ cards: [card(8)] } as never);
    expect([right.accepted, right.standing]).toEqual([true, undefined]);
    // Once it is right, the same mistake is a new one, and refused.
    expect(registry.register({ cards: [card('8')] } as never).accepted).toBe(false);
  }, 30_000);

  // A change cannot add a step: only a hand can, in brands/scales.json. The colours sent for it must not read as all well.
  test('are said after a brand change, for a step added by hand that has no floor', () => {
    rmSync(file(), { force: true });
    const json = <T>(path: string): T => JSON.parse(readFileSync(join(root, path), 'utf8')) as T;
    const before = { scales: readFileSync(join(root, 'brands', 'scales.json'), 'utf8'), floors: readFileSync(join(root, 'brands', 'floors.json'), 'utf8') };
    const scales = json<{ scales: { wash: { steps: string[] } } }>('brands/scales.json');
    scales.scales.wash.steps.push('sunny');
    writeFileSync(join(root, 'brands', 'scales.json'), JSON.stringify(scales));
    const registry = new Registry(root);
    const colours = { '--wash-sunny': '#ffffaa', '--wash-sunny-text': '#000000' };
    const sent = { brands: { a: colours, b: colours, c: colours } };
    const found = (answer: { standing?: readonly { code: string }[] }): string[] => (answer.standing ?? []).map(problem => problem.code).filter(code => code === 'IR501' || code === 'IR511');
    const without = registry.register(sent);
    expect([without.accepted, found(without)]).toEqual([true, ['IR511']]);
    // A change that writes no brand file is not held up, and hears nothing of it.
    const other = registry.register({ cards: [{ ...card(8), name: 'unrelated' }] } as never);
    expect([other.accepted, other.standing]).toEqual([true, undefined]);
    const floors = json<unknown[]>('brands/floors.json');
    floors.push({ text: '--wash-sunny-text', on: '--wash-sunny', min: 4.5, kind: 'text', why: 'Words on the sunny wash must be readable.' });
    writeFileSync(join(root, 'brands', 'floors.json'), JSON.stringify(floors));
    const right = registry.register(sent);
    expect([right.accepted, found(right)]).toEqual([true, []]);
    // With the floor there, a colour that fails it is a new error: refused with the check's code, and nothing is written.
    const css = readFileSync(join(root, 'brands', 'a.css'), 'utf8');
    const bad = registry.register({ brands: { a: { '--wash-sunny-text': '#ffffff' } } });
    expect([bad.accepted, bad.written]).toEqual([false, []]);
    expect(bad.problems.map(problem => problem.code)).toContain('IR505');
    expect(readFileSync(join(root, 'brands', 'a.css'), 'utf8')).toBe(css);
    writeFileSync(join(root, 'brands', 'scales.json'), before.scales);
    writeFileSync(join(root, 'brands', 'floors.json'), before.floors);
  }, 60_000);

  test('are in the words an AI tool reads', async () => {
    writeFileSync(file(), JSON.stringify(card('8')));
    const client = new Client({ name: 'service-test', version: '0.0.0' });
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(import.meta.dir, '..', 'src', 'cli.ts'), root], stderr: 'ignore' }));
    try {
      const send = async (size: unknown): Promise<string> => (await client.callTool({ name: 'register', arguments: { cards: [card(size)] } })).content.map(part => (part.type === 'text' ? part.text : '')).join('\n');
      const wrong = await send('8');
      expect(wrong).toStartWith('Accepted.');
      expect(wrong).toContain('Still wrong where you changed things');
      expect(wrong).toContain('IR105');
      expect(await send(8)).not.toContain('Still wrong');
      expect(readFileSync(file(), 'utf8')).not.toContain('"8"');
    } finally {
      await client.close();
    }
  }, 30_000);
});
