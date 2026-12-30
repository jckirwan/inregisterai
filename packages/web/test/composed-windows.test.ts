import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { INVERSE_SETTINGS } from './dark-area-settings.ts';
import { loadDefinition } from '@inregister/definition';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

type Seen = Record<string, Record<string, any>> & { errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'composed-windows.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

const has = (list: unknown, ...names: string[]): void => {
  for (const name of names) expect(list as string[]).toContain(name);
};

describe('the dialog and the drawer are compositions opened by their handles (0056)', () => {
  test('each card is a composition with no code, no passes, no open setting and no close event, and keeps its settings and words', () => {
    for (const name of ['dialog', 'drawer']) {
      const card = SAMPLE.entries[name];
      expect([card?.kind, card?.level, 'passes' in (card ?? {}), card?.targets, card?.events]).toEqual(['composition', 'block', false, undefined, undefined]);
      const props = Object.keys((card?.props as { properties?: object } | undefined)?.properties ?? {});
      expect(props).not.toContain('open');
      has(props, 'closetap', 'titlesize', 'titleleading', 'titleface', 'titlecase', 'titletracking', 'titletone', 'padding', 'round', 'backdropblur', 'width');
      expect(Object.keys(card?.text ?? {})).toEqual(['title', 'description', 'closelabel']);
      expect(card?.print).toBe('hidden');
    }
    has(Object.keys((SAMPLE.entries['dialog']?.props as { properties?: object }).properties ?? {}), 'height', 'size', 'edge', 'scrolling', 'resettabs');
    has(Object.keys((SAMPLE.entries['drawer']?.props as { properties?: object }).properties ?? {}), 'side', 'motion', 'surface', 'titleicon');
    expect(SAMPLE.entries['dialog']?.slots).toEqual(['body', 'footer', 'head']);
  });

  test('a use draws one overlay each, never a coded element, and nothing is said on the console', () => {
    expect([seen['dialog']?.['overlays'], seen['dialog']?.['coded']]).toEqual([4, 0]);
    expect(seen.errors).toEqual([]);
  });

  test('the dialog is named by its rank 2 title, which takes its own looks per screen', () => {
    expect([seen['dialog']?.['named'], seen['dialog']?.['rank']]).toEqual([true, 'h2']);
    has(seen['dialog']?.['title'], 'ir-tone-accent', 'ir-size-lede', 'ir:sm:ir-size-heading', 'ir-leading-snug', 'ir:lg:ir-leading-normal');
  });

  test('closetap reaches its own close button alone, not the buttons the page put inside', () => {
    has(seen['dialog']?.['closeTap'], 'ir-tap-roomy');
    expect(seen['dialog']?.['closeLabel']).toBe('Close');
    expect((seen['dialog']?.['saveTap'] as string[]).filter(name => name.startsWith('ir-tap-'))).toEqual([]);
    has(seen['drawer']?.['closeTap'], 'ir-tap-compact');
  });

  test('its head, body and footer hold what the page gave them; with scrolling body the body is a named region', () => {
    expect([seen['dialog']?.['head'], seen['dialog']?.['body'], seen['dialog']?.['footer']]).toEqual([true, true, true]);
    expect(seen['dialog']?.['region']).toEqual({ role: 'region', tab: 0, named: true });
    has(seen['dialog']?.['dialogClasses'], 'ir:overflow-hidden', 'ir:ir-motion-dialog', 'ir:bg-ir-overlay');
    has(seen['dialog']?.['padding'], 'ir-padding-4', 'ir:md:ir-padding-5', 'ir:pb-ir-3!');
    expect(seen['dialog']?.['resets']).toBe('true');
  });

  test('a head or footer left out takes no room', () => {
    expect(seen['bare']).toEqual({ headRows: 0, footerEmpty: true });
  });

  test('it opens by its handle, Escape closes it through the stack, and focus goes back to the button', () => {
    expect(seen['dialog']?.['open']).toBe(false);
    expect(seen['opened']).toEqual({ open: true });
    expect(seen['escaped']).toEqual({ open: false, focusBack: true });
  });

  test('its close button closes it, and so does a page button with a close step', () => {
    expect(seen['closedByButton']).toEqual({ open: false });
    expect(seen['closedByPage']).toEqual({ open: false });
  });

  test('the drawer stands on the end side by default, sliding in, and on start when asked, fading', () => {
    has(seen['drawer']?.['classes'], 'ir:ms-auto', 'ir:h-dvh', 'ir:ir-motion-drawer', 'ir:[--ir-from:100%]');
    has(seen['drawer']?.['leftClasses'], 'ir:me-auto', 'ir:[--ir-from-opacity:0]');
  });

  test('its title has its icon in the same tone, hidden from a screen reader, and per-screen looks', () => {
    has(seen['drawer']?.['title'], 'ir-tone-accent', 'ir-size-title', 'ir:lg:ir-size-heading', 'ir-leading-tight');
    expect([seen['drawer']?.['icon'], seen['drawer']?.['iconHidden']]).toEqual(['download', 'true']);
  });

  test('on the inverse surface it swaps the settings for everything inside', () => {
    // Two classes point the settings at the inverse panel's (#530). What a browser draws of them is held in drawer-link.test.ts.
    has(seen['drawer']?.['classes'], 'ir:bg-ir-surface', 'ir:ir-area', 'ir:ir-inverse');
    expect(seen['drawer']?.['style']).toBeNull();
    expect([INVERSE_SETTINGS['--color-overlay'], INVERSE_SETTINGS['--ir-area-fill']]).toEqual(['var(--ir-area-fill)', 'var(--inverse-panel)']);
  });

  test('print: show on the use is written on its overlay, so the closed drawer prints its words', () => {
    expect(seen['drawer']?.['print']).toBe('show');
    expect(seen['drawer']?.['body']).toBe(true);
  });

  test('the drawer opens by its handle and Escape closes it', () => {
    expect([seen['drawer']?.['open'], seen['drawerOpened'], seen['drawerEscaped']]).toEqual([false, { open: true }, { open: false }]);
  });
});
