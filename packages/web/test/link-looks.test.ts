import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Classes = string[];
type Seen = Record<'plain' | 'spaced' | 'start' | 'startIcon' | 'plainIcon' | 'startButton' | 'button' | 'link' | 'plainRow' | 'pushed' | 'raised', Classes> & { pairs: Record<string, [Classes, Classes]> };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'link-looks.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  seen = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}') as Seen;
}, 60_000);

/** The classes that decide how tall a button is drawn: its density, its room above and below and to the sides, and its words. */
const height = (classes: Classes): Classes => classes.filter(one => /^(ir-density-|ir:min-h-|ir:py-|ir:px-|ir:text-ir-size|ir:text-\(length|ir:ir-frame-button|ir:ir-type-button)/.test(one)).sort();

describe('small looks for links, rows and cards (#369)', () => {
  test('an outside link says nothing new until it is asked', () => {
    expect(seen.plain).toContain('ir:items-center');
    expect(seen.plain).toContain('ir:text-ir-ink');
    expect(seen.plain).toContain('ir:inline-flex');
    // The brand's button height and padding, as a `button` has. Their defaults are the tap height and the second and fourth steps of space.
    for (const one of ['ir:min-h-ir-button', 'ir:py-ir-button-y', 'ir:px-ir-button-x']) expect(seen.button).toContain(one);
    expect([...seen.plain, ...seen.button].filter(one => one.startsWith('ir-'))).toEqual([]);
    expect(seen.plainIcon).not.toContain('ir:self-start');
  });

  test('a gap is a step, and a tone takes the place of the words\' colour', () => {
    expect(seen.spaced).toContain('ir-gap-1');
    expect(seen.spaced).toContain('ir-tone-muted');
    expect(seen.spaced).not.toContain('ir:text-ir-ink');
    expect(seen.spaced).toContain('ir:underline');
  });

  test('align start sets the words at the start and the symbol beside the first line', () => {
    expect(seen.start).toContain('ir:text-start');
    expect(seen.start).toContain('ir:items-start');
    expect(seen.start).not.toContain('ir:items-center');
    expect(seen.startIcon).toContain('ir:self-start');
    expect(seen.startButton).toContain('ir:text-start');
    for (const gone of ['ir:text-center', 'ir:justify-center', 'ir:inline-flex']) expect(seen.startButton).not.toContain(gone);
  });

  test('at a density step a button look takes what a button takes', () => {
    for (const [name, [linked, pressed]] of Object.entries(seen.pairs)) expect([name, height(linked)]).toEqual([name, height(pressed)]);
  });

  test('the line under a link reads the brand\'s line colour', () => {
    expect(seen.link).toContain('ir:decoration-(color:--link-line-colour)');
    expect(seen.plain).toContain('ir:decoration-(color:--link-line-colour)');
  });

  test('a row pushes its last item only when asked', () => {
    expect(seen.pushed).toContain('ir:*:last:ms-auto');
    expect(seen.plainRow).not.toContain('ir:*:last:ms-auto');
  });

  test('a raised card has the raised surface and no frame', () => {
    expect(seen.raised).toContain('ir:bg-ir-raised');
    expect(seen.raised.filter(one => /frame|rounded|shadow|border/.test(one))).toEqual([]);
  });
});
