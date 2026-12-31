import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown>;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'button-looks.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  const said = JSON.parse(lines[lines.length - 1] ?? '{}') as { seen?: Record<string, unknown> };
  if (said.seen === undefined) throw new Error(run.stderr.toString());
  seen = said.seen;
}, 60_000);

describe('buttons, links, tags, badges, keys and dots (0196)', () => {
  test('a link that is off has no address, is still a link, and says why', () => {
    expect(seen['off']).toEqual({ href: null, role: 'link', tab: '0', disabled: 'true', described: true, line: true });
  });

  test('a waiting link with no icon hides its words under the spinner', () => {
    expect(seen['busy']).toEqual([true]);
  });

  test('a current button says so and is marked, and a picture can be the whole of a button', () => {
    expect(seen['chosen']).toEqual({ current: 'true', mark: true });
    expect(seen['pictured']).toEqual({ name: 'Open the picture', holds: true });
  });

  test('a tag can be off, a badge takes a tone and a symbol, and a key and a dot can be dressed', () => {
    expect(seen['tag']).toEqual({ off: true, reason: 'Sold out' });
    expect(seen['badge']).toEqual({ tone: true, symbol: true });
    expect(seen['key']).toEqual({ words: 'Command', unseen: true });
    expect(seen['dot']).toEqual(['ir-iconsize-large', 'ir-dot-tone', 'ir-ring-thin']);
    expect([seen['apart'], seen['edge']]).toEqual([true, true]);
  });
});
