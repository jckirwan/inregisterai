import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Svg { classes: string; viewBox: string; focusable: string; caps: string; d: string[] }
interface Drawn { tag: string; icon: string; hidden: string; classes: string; svgs: Svg[]; children: number }
interface Seen {
  close: Drawn; add: Drawn; x: Drawn; next: Drawn; star: Drawn; pin: Drawn; pinFlip: Drawn; pinStill: Drawn; nope: Drawn; behind: Drawn; builtIns: Drawn[];
  labelled: { role: string; icon: string; svgs: number };
  unnamed: string;
  button: { icon: string; svgs: number };
  pagination: { before: number; after: number };
  labelIcons: { link: string[]; button: string[]; bare: { children: number; text: string } };
}

let seen: Seen;
beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'icons.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('drawing an icon from the brand sets', () => {
  test('draws one svg per set, inside a hidden box', () => {
    expect(seen.close.tag).toBe('span');
    expect(seen.close.icon).toBe('close');
    expect(seen.close.hidden).toBe('true');
    expect(seen.close.classes).toBe('ir:inline-flex ir:size-ir-icon ir:shrink-0');
    expect(seen.close.svgs.map(svg => svg.classes.split(' ')[0])).toEqual(['ir-set-lucide', 'ir-set-material']);
    expect(seen.close.svgs.map(svg => svg.viewBox)).toEqual(['0 0 24 24', '0 -960 960 960']);
    expect(seen.close.svgs.every(svg => svg.focusable === 'false')).toBe(true);
  });

  test('an old name draws the shared icon', () => {
    expect(seen.add.svgs[0]?.d).toEqual(['M5 12h14', 'M12 5v14']);
    expect(seen.x.svgs).toHaveLength(2);
  });

  test('a line set is stroked and a fill set is filled', () => {
    const [line, fill] = seen.close.svgs;
    expect(line?.classes).toContain('ir:stroke-current');
    expect(line?.classes).toContain('ir:fill-none');
    expect(line?.caps).toBe('round');
    expect(fill?.classes).toContain('ir:fill-current');
    expect(fill?.classes).not.toContain('ir:stroke-current');
  });

  test('right to left turns round only the icons that point along the reading direction', () => {
    expect(seen.next.svgs).toHaveLength(2);
    expect(seen.next.svgs.every(svg => svg.classes.includes('ir:rtl:-scale-x-100'))).toBe(true);
    expect(seen.star.svgs.some(svg => svg.classes.includes('ir:rtl:-scale-x-100'))).toBe(false);
  });

  test('a pin draws one svg from its own set', () => {
    expect(seen.pin.svgs).toHaveLength(1);
    expect(seen.pin.svgs[0]?.classes).toContain('ir-set-pinned');
    expect(seen.pin.svgs[0]?.classes).toContain('ir:fill-current');
  });

  test('a pinned icon turns round when its set lists the full key, and only then', () => {
    expect(seen.pinFlip.svgs).toHaveLength(1);
    expect(seen.pinFlip.svgs[0]?.classes).toContain('ir:rtl:-scale-x-100');
    expect(seen.pinStill.svgs[0]?.classes).not.toContain('ir:rtl:-scale-x-100');
  });

  test('a built-in property name such as constructor is not an icon', () => {
    expect(seen.builtIns.length).toBe(6);
    for (const drawn of seen.builtIns) expect({ ...drawn, icon: null }).toEqual({ ...seen.nope, icon: null });
  });

  test('an unknown name, or a definition with no icons, is an empty box and not an error', () => {
    for (const empty of [seen.nope, seen.behind]) {
      expect(empty.tag).toBe('span');
      expect(empty.children).toBe(0);
      expect(empty.classes).toBe('ir:inline-flex ir:size-ir-icon ir:shrink-0');
    }
  });

  test('ir-icon takes any name, and a label still makes it an image', () => {
    expect(seen.labelled.role).toBe('img');
    expect(seen.labelled.icon).toBe('star');
    expect(seen.labelled.svgs).toBe(2);
    expect(seen.unnamed).toBe('info');
  });

  test('a button with an icon frame takes a pinned name', () => {
    expect(seen.button).toEqual({ icon: 'material:close', svgs: 1 });
  });

  test('a link and a button carry an icon beside their words, hidden from a screen reader', () => {
    expect(seen.labelIcons.link).toEqual(['words:Read more', 'icon:true']);
    expect(seen.labelIcons.button).toEqual(['icon:true', 'words:Save']);
    expect(seen.labelIcons.bare).toEqual({ children: 0, text: 'Plain' });
  });

  test('the pages look (pagination) removes its edge icon whole, with no box left behind', () => {
    expect(seen.pagination.before).toBe(1);
    expect(seen.pagination.after).toBe(0);
  });
});
