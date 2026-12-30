import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

interface Seen {
  overlay: {
    tag: string | null;
    childInside: boolean;
    name: string | null;
    describedOnDialog: string | null;
    describedOnBlock: string | null;
    closedAtFirst: boolean | null;
    openedOnTrue: boolean | null;
    keptOnRedraw: boolean;
    stillOpen: boolean | null;
    looks: string;
    raisedOnBrowserClose: number;
    openAttributeAfter: string | null;
    reopenedByRedraw: boolean | null;
    raisedOnPageClose: number;
    reopened: boolean | null;
    closedByPage: boolean | null;
    raisedAfterPage: number;
    fullLooks: string;
    bodyLooks: string;
  };
  parts: Record<string, any>;
  group: {
    start: { role: string | null; name: string | null; looks: string; childrenKept: boolean };
    told: { role: string | null; name: string | null; looks: string };
    nameless: { name: string | null; missing: string | null };
  };
}

let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'overlay-and-option-group.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('overlay and option-group (#173, 0053)', () => {
  test('both are atoms that name their kept control, with no words and no behaviour of their own', () => {
    const overlay = SAMPLE.entries['overlay'];
    const group = SAMPLE.entries['option-group'];
    expect([overlay?.level, overlay?.control, overlay?.madeFrom ?? []]).toEqual(['atom', 'dialog', []]);
    expect([group?.level, group?.control, group?.madeFrom ?? [], group?.children]).toEqual(['atom', 'self', [], 'free']);
    expect(group?.text?.['label']?.required).toBe(true);
    expect(Object.keys(overlay?.events ?? {})).toEqual(['close']);
    expect(group?.events ?? {}).toEqual({});
  });

  test('the overlay is the browser modal dialog, holding what the page put in it, named by its label', () => {
    expect(seen.overlay.tag).toBe('dialog');
    expect(seen.overlay.childInside).toBe(true);
    expect(seen.overlay.name).toBe('A note');
    expect([seen.overlay.describedOnDialog, seen.overlay.describedOnBlock]).toEqual(['note-body', null]);
  });

  test('open is read when it changes, and the browser closing it raises close', () => {
    expect([seen.overlay.closedAtFirst, seen.overlay.openedOnTrue, seen.overlay.stillOpen]).toEqual([false, true, true]);
    expect(seen.overlay.keptOnRedraw).toBe(true);
    expect([seen.overlay.raisedOnBrowserClose, seen.overlay.openAttributeAfter]).toEqual([1, 'true']);
    expect(seen.overlay.reopenedByRedraw).toBe(false);
    expect([seen.overlay.raisedOnPageClose, seen.overlay.reopened, seen.overlay.closedByPage, seen.overlay.raisedAfterPage]).toEqual([1, true, false, 1]);
  });

  test('every look is a brand step, with motion from the brand', () => {
    for (const name of ['ir:ir-motion-dialog', 'ir:ir-motion-backdrop', 'ir-panel-small', 'ir-round-control', 'ir-backdropblur-soft']) expect(seen.overlay.looks.split(' ')).toContain(name);
    // The padding step is on the part that holds what the page put in it.
    expect(seen.overlay.bodyLooks.split(' ')).toContain('ir-padding-5');
    expect(seen.overlay.fullLooks).not.toMatch(/ir-round-|rounded/);
  });

  test('the overlay holds a top, a body and a footer, each with what its slot holds (0056)', () => {
    const { partsAt, placedLater } = seen.parts;
    expect(partsAt).toEqual({ order: ['top', 'body', 'footer'], head: true, words: true });
    expect(placedLater).toEqual({ inFooter: true, footerHidden: false });
  });

  test('a part with nothing in it takes no room; an empty footer stays only to hold the fade', () => {
    const { emptyFooter, bareParts } = seen.parts;
    expect(emptyFooter.topHidden).toBe(false);
    expect(emptyFooter.hidden).toBe(false);
    for (const name of ['ir:h-0', 'ir:p-0!', 'ir:sticky']) expect(emptyFooter.classes.split(' ')).toContain(name);
    expect(bareParts.topHidden).toBe(true);
    // With no top above it, the body takes the padding all round.
    expect(bareParts.body.split(' ')).toContain('ir:p-ir-4');
    expect(bareParts.body).not.toContain('pt-0');
  });

  test('the parts share the padding step, with less where two meet, and stick while the window scrolls', () => {
    const { shared } = seen.parts;
    for (const name of ['ir-padding-5', 'ir:pb-ir-3!', 'ir:sticky', 'ir:top-0', 'ir:bg-inherit']) expect(shared.top.split(' ')).toContain(name);
    for (const name of ['ir-padding-5', 'ir:pt-0!']) expect(shared.body.split(' ')).toContain(name);
    for (const name of ['ir-padding-5', 'ir:pt-ir-3!', 'ir:sticky', 'ir:bottom-0', 'ir:data-ir-end:before:invisible']) expect(shared.footer.split(' ')).toContain(name);
  });

  test('with scrolling body only the body scrolls, as a named region the Tab key reaches, its fade tied to its own scroll', () => {
    const { scrollsBody } = seen.parts;
    expect(scrollsBody.dialog.split(' ')).toContain('ir:overflow-hidden');
    expect([scrollsBody.role, scrollsBody.tab, scrollsBody.named]).toEqual(['region', 0, 'framed-title']);
    for (const name of ['ir:overflow-auto', 'ir:ir-focus-inset']) expect(scrollsBody.classes.split(' ')).toContain(name);
    expect(scrollsBody.footer).not.toContain('ir:sticky');
  });

  test('with resettabs it sends ir-first to every tab list inside each time it opens, without bubbling', () => {
    expect(seen.parts.resets).toEqual([1, 1]);
  });

  test('against a side it fills that side, comes in by its motion, takes the surface step and rounds only the corners that face the page', () => {
    const { side, bottom } = seen.parts;
    for (const name of ['ir:ms-auto', 'ir:h-dvh', 'ir-panel-small', 'ir-corner-card', 'ir:rounded-s-(--ir-corner)', 'ir:ir-motion-drawer', 'ir:[--ir-pace:var(--motion-spring)]', 'ir:ir-area', 'ir:ir-inverse', 'ir:bg-ir-surface']) expect(side.classes.split(' ')).toContain(name);
    expect(side.classes).not.toContain('ir:ir-motion-dialog');
    // Its classes hand it the brand's inverse pair, so its own style says nothing (#530). What they draw is in dark-area.test.ts.
    expect(side.style).toBeNull();
    for (const name of ['ir:mt-auto', 'ir:max-h-(--sheet-max)', 'ir:rounded-t-(--ir-corner)']) expect(bottom.split(' ')).toContain(name);
    expect(bottom).not.toContain('ir-motion-drawer');
  });

  test('centred, its edge, the size of its words and its height are steps', () => {
    for (const name of ['ir:ir-frame-strong', 'ir-size-small', 'ir-height-half', 'ir:open:flex-col']) expect(seen.parts.centredLooks.split(' ')).toContain(name);
  });

  test('the option group is a named group until a behaviour tells it its role', () => {
    expect(seen.group.start).toEqual({ role: 'group', name: 'Size', looks: expect.stringContaining('ir:flex-row') as unknown as string, childrenKept: true });
    expect(seen.group.start.looks.split(' ')).toContain('ir-gap-2');
    expect(seen.group.told.role).toBe('listbox');
    expect(seen.group.told.name).toBe('Sizes');
    expect(seen.group.told.looks.split(' ')).toContain('ir-gap-4');
    expect(seen.group.nameless).toEqual({ name: null, missing: 'label' });
  });
});
