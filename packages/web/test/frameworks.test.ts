import { beforeAll, describe, expect, spyOn, test } from 'bun:test';
import { join } from 'node:path';
import { resolveText, type Language, type Scope } from '../src/render/resolve.ts';

interface Seen {
  list: { hostAria: string | null; hostId: string | null; role: string | null; itemRole: string | null };
  form: { hostAria: string | null; hostId: string | null; innerTag: string; innerAria: string | null; innerId: string | null };
  navigate: { heard: { to: string; cancelable: boolean }[]; firstPrevented: boolean; secondPrevented: boolean; modifiedHeard: boolean };
  image: { events: string[]; alt: string | null; decorativeAlt: string | null; decorativeDrawn: boolean };
  alert: { role: string | null; labelled: boolean };
  fieldError: string | null;
}

let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'frameworks.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('blocks in an app whose framework owns the page', () => {
  test('a block that is itself the list keeps its id and aria-*, and gives each child its role', () => {
    expect(seen.list).toEqual({ hostAria: 'Steps again', hostId: 'steps', role: 'list', itemRole: 'listitem' });
  });

  test('id and aria-* on a block that draws a real element reach that element, and leave the block', () => {
    expect(seen.form).toEqual({ hostAria: null, hostId: null, innerTag: 'form', innerAria: 'Sign up', innerId: 'signup' });
  });

  test('a plain click on a link raises a cancelable navigate with the route; a router that cancels it stops the page load', () => {
    expect(seen.navigate.heard).toEqual([
      { to: '/pricing', cancelable: true },
      { to: '/pricing', cancelable: true },
    ]);
    expect(seen.navigate.firstPrevented).toBe(false);
    expect(seen.navigate.secondPrevented).toBe(true);
  });

  test('a click with a modifier key is not offered to the router', () => {
    expect(seen.navigate.modifiedHeard).toBe(true);
  });

  test('a picture raises load and error, and a decorative one has an empty alternative', () => {
    expect(seen.image.events).toEqual(['load', 'error']);
    expect(seen.image.alt).toBe('A bridge');
    expect(seen.image.decorativeDrawn).toBe(true);
    expect(seen.image.decorativeAlt).toBe('');
  });

  test('a message card named by a part is a group (as an alert draws it), and a field error is live', () => {
    expect(seen.alert).toEqual({ role: 'group', labelled: true });
    expect(seen.fieldError).toBe('alert');
  });
});

describe('a word the language does not have', () => {
  const language: Language = { id: 'en', words: {} };
  const scope = { props: {}, text: {}, content: undefined, data: {}, state: undefined, vars: {}, slots: {} } as unknown as Scope;

  test('shows nothing and says so once in the console, naming the key', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {});
    expect(resolveText({ $word: 'hero.missing' }, scope, language)).toBe('');
    expect(resolveText({ $word: 'hero.missing' }, scope, language)).toBe('');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('hero.missing');
    warn.mockRestore();
  });
});
