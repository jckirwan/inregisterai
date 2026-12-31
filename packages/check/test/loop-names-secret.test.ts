import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { checkWith, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

/**
 * The drawer lets a loop name win over every start of a path, so the trace of secrets (0073, IR661) reads it as the loop's
 * item too. A list item called `content` or `state` is not the page's content or the shared state.
 */
type Loose = Record<string, any>;
const bind = (path: string): Loose => ({ $bind: path });
const words = { type: 'string' };

function said(nodes: Loose[]): string[] {
  return checkWith(definition => {
    const d = definition as unknown as Loose;
    const slices: Loose = { list: { purpose: 'Test.', shape: { type: 'object', properties: { q: words }, required: ['q'] }, initial: { q: '' }, address: { q: 'q' } } };
    const actions: Loose = { 'list.search': { purpose: 'Sets the words.', takes: { type: 'object', properties: { q: words }, required: ['q'] }, sets: { 'list.q': bind('args.q') } } };
    Object.assign(d['contract'].state, slices);
    Object.assign(d['contract'].actions, actions);
    d['owners']['list'] = { name: 'list', file: 'state/list.json', purpose: 'Test.', slices, actions, extra: [] };
    const item = { type: 'object', properties: { key: words, password: words, kind: { enum: ['password'] }, other: { type: 'object', properties: { plain: { enum: ['password'] } } } } };
    d['entries']['list-page'] = {
      name: 'list-page', level: 'page', kind: 'composition', route: '/list-test', purpose: 'Test.', file: 'pages/list.json', address: ['list'],
      content: { key: 'logins', handedIn: true, shape: { type: 'object', properties: { title: words, logins: { type: 'array', items: item } } } },
      composition: nodes,
    };
    void SAMPLE;
  })
    .filter(problem => problem.code === 'IR661')
    .map(problem => problem.message);
}

const sends = (as: string, path: string): Loose => ({
  use: 'button', each: bind('content.logins'), as, key: bind(`${as}.key`), text: { label: bind(`${as}.key`) },
  on: { press: { action: 'list.search', args: { q: bind(path) } } },
});

/** A field whose kind is read from the loop's item, under a name that is also a start of a path. */
const field = (as: string, kind: string): Loose => ({
  use: 'text-field', each: bind('content.logins'), as, key: bind(`${as}.key`), props: { name: 'word', kind: bind(kind) }, text: { label: bind(`${as}.key`) },
  on: { change: { action: 'list.search', args: { q: bind('event.value') } } },
});

describe('a loop named like a start of a path carries a secret', () => {
  for (const name of ['item', 'content', 'text', 'state', 'props', 'data', 'event', 'handle']) {
    test(`a field named password, from a loop named ${name}`, () => {
      expect(said([sends(name, `${name}.password`)]).join(' ')).toContain('secret');
    });
  }
  test('a kind read from a loop named props may be a password', () => {
    expect(said([field('props', 'props.kind')]).join(' ')).toContain('password field');
  });
  test('a kind read from a loop named state may be a password', () => {
    expect(said([field('state', 'state.other.plain')]).join(' ')).toContain('password field');
  });
});
