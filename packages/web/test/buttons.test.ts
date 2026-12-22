import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  looks340: Record<'dashed' | 'dashedFilled' | 'toned' | 'padded' | 'paddedCompact' | 'success' | 'successIcon' | 'successLink', string[]>;
  tap: Record<string, unknown>;
  loud: string[];
  quiet: string[];
  old: string[];
  typed: string[];
  details: string[];
  oldRegular: string[];
  textCompact: string[];
  textRegular: string[];
  nudgedIcon: string[];
  nudgedButton: string[];
  unnudged: string;
  pill: { classes: string[]; icon: boolean; display: string[] };
  plainLink: string[];
  iconOnly: { classes: string[]; words: string; name: string; icon: string };
  iconOnlyNoIcon: { text: string; hidden: boolean };
  covering: string[];
  loudAction: string[];
  offSeen: { ariaDisabled: string; describedBy: string; noteId: string; note: string; focusable: boolean; pressed: number };
  onSeen: { ariaDisabled: string | null; note: boolean };
  field: { readonly: boolean; ariaDisabled: string; described: string };
  group: { segments: boolean; radios: number; dense: number; straysHidden: boolean };
}
let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'buttons.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('buttons take emphasis and density steps', () => {
  test('emphasis and density are classes for a step', () => {
    expect(seen.loud).toContain('ir-emphasis-danger');
    expect(seen.loud).toContain('ir-density-compact');
  });
  test('a quiet button loses its shadow, and keeps only the brand\'s quiet edge (#141)', () => {
    expect(seen.quiet).toContain('ir-emphasis-quiet');
    expect(seen.quiet).toContain('ir-quiet-edge');
    expect(seen.quiet).not.toContain('ir-quiet');
  });
  test('size is now the size of the words, so size small is small words and not the compact density (#126)', () => {
    expect(seen.old).toContain('ir-size-small');
    expect(seen.old).not.toContain('ir:text-ir-size-button');
    expect(seen.old).not.toContain('ir:px-ir-3');
  });
  test('the old size regular, which is no size step, still draws as before', () => {
    expect(seen.oldRegular).toContain('ir:text-ir-size-button');
    expect(seen.oldRegular.filter(one => one.startsWith('ir-size-'))).toEqual([]);
  });
  test('a typed-in emphasis is ignored, not written as a class', () => {
    expect(seen.typed.filter(one => one.startsWith('ir-emphasis'))).toEqual([]);
  });
});

describe('a tap step on one use (0029)', () => {
  test('unset, a button adds no tap class and its control reads the brand\'s button height, which a tap step sets', () => {
    expect(seen.tap['plain']).toEqual([]);
    expect(seen.tap['innerReadsTap']).toBe(true);
  });
  test('a step is a class on the block, which sets --tap-min for what it draws', () => {
    expect(seen.tap['roomy']).toEqual(['ir-tap-roomy']);
    expect(seen.tap['field']).toEqual(['ir-tap-compact']);
  });
  test('changing the step swaps the class, and taking it away removes it', () => {
    expect(seen.tap['changed']).toEqual(['ir-tap-compact']);
    expect(seen.tap['removed']).toEqual([]);
  });
  test('a framework that sets className does not take the step away', () => {
    expect(seen.tap['afterClassName']).toEqual(['ir-tap-compact']);
    expect(seen.tap['hostKept']).toBe(true);
  });
  test('a typed-in size is ignored, not written as a class', () => {
    expect(seen.tap['typed']).toEqual([]);
  });
});

describe('buttons take a size, a face, a short text height and an icon that reacts (#126)', () => {
  test('size and face are steps of the brand scales, in place of the button size', () => {
    expect(seen.details).toContain('ir-size-small');
    expect(seen.details).toContain('ir-face-code');
    expect(seen.details).not.toContain('ir:text-ir-size-button');
  });
  test('a text button at the compact density has no padding and no tap height, so it is the compact height', () => {
    expect(seen.textCompact).toContain('ir-density-compact');
    expect(seen.textCompact.filter(one => /^(py|px|min-h)-/.test(one))).toEqual([]);
  });
  test('a text button with no density keeps the tap height, as before', () => {
    expect(seen.textRegular).toContain('ir:min-h-ir-tap');
    expect(seen.textRegular).toContain('ir:py-ir-2');
  });
  test('with cardhover nudge only the icon moves', () => {
    expect(seen.nudgedIcon).toContain('ir:ir-cardhover-nudge');
    expect(seen.nudgedButton).not.toContain('ir:ir-cardhover-nudge');
    expect(seen.unnudged).toBe('Next');
  });
});

describe('outside-link takes an icon, emphasis, cover and icon only (#126)', () => {
  test('drawn as a button it takes an emphasis step and an icon', () => {
    expect(seen.pill.classes).toContain('ir-emphasis-secondary');
    expect(seen.pill.classes).toContain('ir:w-full');
    expect(seen.pill.icon).toBe(true);
    expect(seen.pill.display).toContain('ir:block');
  });
  test('drawn as a link it draws no emphasis, which the check refuses there', () => {
    expect(seen.plainLink.filter(one => one.startsWith('ir-emphasis'))).toEqual([]);
    expect(seen.plainLink).toContain('ir:underline');
  });
  test('icon only hides the words from the eye, keeps them as its name, and stays tap sized', () => {
    expect(seen.iconOnly.words).toBe('ir:sr-only');
    expect(seen.iconOnly.name).toBe('Source code');
    expect(seen.iconOnly.icon).toBe('true');
    expect(seen.iconOnly.classes).toContain('ir:min-w-ir-tap');
    expect(seen.iconOnly.classes).toContain('ir:min-h-ir-tap');
  });
  test('icon only with no icon shows its words, so the link is never empty', () => {
    expect(seen.iconOnlyNoIcon).toEqual({ text: 'Source code', hidden: false });
  });
  test('it can cover its card and react to it', () => {
    expect(seen.covering).toContain('ir:ir-cover');
    expect(seen.covering).toContain('ir:ir-cardhover-nudge');
  });
  test('the action colour is not painted over a button look', () => {
    expect(seen.loudAction).not.toContain('ir:ir-cardhover-action');
  });
});

describe('a disabled control says why and ignores presses', () => {
  test('it stays focusable, says aria-disabled and ties the reason to the control', () => {
    expect(seen.offSeen.ariaDisabled).toBe('true');
    expect(seen.offSeen.focusable).toBe(true);
    expect(seen.offSeen.note).toBe('Add a card first.');
    expect(seen.offSeen.describedBy).toContain(seen.offSeen.noteId);
  });
  test('a press does nothing', () => {
    expect(seen.offSeen.pressed).toBe(0);
  });
  test('when it is enabled again the reason and the marks go', () => {
    expect(seen.onSeen).toEqual({ ariaDisabled: null, note: true });
  });
  test('a disabled text box cannot be typed in but is still read out', () => {
    expect(seen.field.readonly).toBe(true);
    expect(seen.field.ariaDisabled).toBe('true');
    expect(seen.field.described).not.toBe('');
  });
});

// Segmented is a composition now (#174): its group and name are held in selection-rest.test.ts.
describe('the segments look of a row', () => {
  test('draws real radios as joined segments, each at the density step of the row, and shows nothing else', () => {
    expect(seen.group).toEqual({ segments: true, radios: 2, dense: 2, straysHidden: true });
  });
});

describe('button looks (#340)', () => {
  test('only a second button is drawn dashed', () => {
    expect(seen.looks340.dashed).toContain('ir-edge-dashed');
    expect(seen.looks340.dashedFilled).not.toContain('ir-edge-dashed');
  });
  test('an edge in the tone is a step of the edge scale', () => {
    expect(seen.looks340.toned).toEqual(expect.arrayContaining(['ir-tone-danger', 'ir-outline-tone']));
  });
  test("a text button with padded keeps the button's room, at each density", () => {
    expect(seen.looks340.padded).toEqual(expect.arrayContaining(['ir:px-ir-button-x', 'ir:py-ir-button-y', 'ir:min-h-ir-button']));
    expect(seen.looks340.paddedCompact).toContain('ir:px-ir-button-x-compact');
  });
  test('success and warning are filled, so an icon on them takes no tone', () => {
    expect(seen.looks340.success).toContain('ir-emphasis-success');
    for (const icon of [seen.looks340.successIcon, seen.looks340.successLink]) expect(icon.filter(name => name.startsWith('ir-tone-') || name.startsWith('ir-icontone-'))).toEqual([]);
  });
});
