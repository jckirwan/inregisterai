import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { generate } from '../src/index.ts';
import { phoneFiles } from '../src/phones.ts';
import { scaleRules } from '../src/web.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

describe('scales in the output', () => {
  test('the web stylesheet has one class for each step of each look setting, reading the step\'s brand setting', () => {
    const css = scaleRules(SAMPLE);
    expect(css).toContain('.ir-gap-0{gap:var(--space-0);--ir-gap:var(--space-0)}');
    expect(css).toContain('.ir-gap-4{gap:var(--space-4);--ir-gap:var(--space-4)}');
    expect(css).toContain('.ir-shadow-raised{--ir-shadow:var(--shadow-raised)}');
    expect(css).toContain('.ir-gap-x-8{column-gap:var(--space-8)}');
    expect(css).toContain('.ir-paddinginline-3{padding-inline:var(--space-3)}');
    expect(css).not.toMatch(/\d+px/);
  });

  test('a fill step writes its colour and the text colour that goes on it', () => {
    const css = scaleRules(SAMPLE);
    expect(css).toContain('.ir-fill-data-1{background-color:var(--data-1);color:var(--data-1-text);accent-color:var(--data-1)}');
    expect(css).toContain('.ir-bar-data-8{--ir-bar:var(--data-8)}');
    expect(css).toContain('.ir-tone-data-3{color:var(--data-3)}');
    expect(css).toContain('.ir-tone-success{color:var(--color-success)}');
  });

  test('a step a customer adds gets its class', () => {
    const more = { ...SAMPLE, scales: { ...SAMPLE.scales, space: { ...SAMPLE.scales['space']!, steps: [...(SAMPLE.scales['space']?.steps ?? []), 9] } } } as Definition;
    expect(scaleRules(more)).toContain('.ir-gap-9{gap:var(--space-9);--ir-gap:var(--space-9)}');
  });

  test('a setting a card takes per screen gets a class for each step at each screen size, smallest first (0040)', () => {
    const css = scaleRules(SAMPLE);
    expect(css).toContain('@media (width >= 48rem){');
    expect(css).toContain('.ir\\:md\\:ir-paddinginline-4{padding-inline:var(--space-4)}');
    expect(css).toContain('.ir\\:2xl\\:ir-gap-6{gap:var(--space-6);--ir-gap:var(--space-6)}');
    expect(css.indexOf('@media (width >= 40rem)')).toBeLessThan(css.indexOf('@media (width >= 96rem)'));
    // Only settings some card takes per screen: a stack's gap is not one, and a fill step never is.
    expect(css).not.toContain('\\:ir-fill-');
    expect(css).not.toContain('\\:ir-tone-');
  });

  test('the frame, measure and stagger steps read their brand settings', () => {
    const css = scaleRules(SAMPLE);
    expect(css).toContain('.ir-frame-wide{max-inline-size:var(--frame-wide)}');
    expect(css).toContain('.ir-measure-regular{max-inline-size:var(--measure-regular)}');
    expect(css).toContain('.ir-stagger-regular{--ir-stagger:var(--stagger-regular)}');
  });

  test('a step a site places in the middle of a scale gets its class, in its place, and the phones list it in order', () => {
    const size = SAMPLE.scales['size']!;
    const after = size.steps.indexOf('body') + 1;
    const steps = [...size.steps.slice(0, after), 'body-plus', ...size.steps.slice(after)];
    const more = { ...SAMPLE, scales: { ...SAMPLE.scales, size: { ...size, steps } } } as Definition;
    const css = scaleRules(more);
    expect(css).toContain('.ir-size-body-plus{font-size:var(--text-body-plus)}');
    expect(css.indexOf('.ir-size-body-plus')).toBeGreaterThan(css.indexOf('.ir-size-body{'));
    expect(css.indexOf('.ir-size-body-plus')).toBeLessThan(css.indexOf('.ir-size-lede'));
    const swift = String(phoneFiles(more).find(file => file.path.endsWith('Scales.swift'))?.content);
    expect(swift.indexOf('body')).toBeLessThan(swift.search(/body-?plus|bodyPlus/i));
  });

  test('each emphasis step points the button states at its own hover and press settings', () => {
    const css = scaleRules(SAMPLE);
    expect(css).toContain('--ir-button-hover-surface:var(--button-quiet-hover-surface)');
    expect(css).toContain('--ir-button-press-border-color:var(--button-danger-press-border-color)');
    expect(css).toContain('--ir-button-hover-text:var(--button-bare-hover-text)');
  });

  test('the stylesheet draws a button under a pointer and pressed, never while disabled, and hover only where a pointer can hover', () => {
    const css = String(generate(SAMPLE).find(file => file.path === 'web/brands.css')?.content);
    expect(css).toContain(':is(.ir-frame-button,.ir\\:ir-frame-button){--ir-button-hover-surface:var(--button-hover-surface)');
    expect(css).toContain('@media (hover:hover){:is(.ir-frame-button,.ir\\:ir-frame-button):hover:not([aria-disabled="true"]){background-color:var(--ir-button-hover-surface)!important');
    expect(css).toContain(':is(.ir-frame-button,.ir\\:ir-frame-button):active:not([aria-disabled="true"]){background-color:var(--ir-button-press-surface)!important');
    // The defaults come before the emphasis classes, so a class's own states win.
    expect(css.indexOf(':is(.ir-frame-button,.ir\\:ir-frame-button){')).toBeLessThan(css.indexOf('.ir-emphasis-quiet{'));
  });

  test('the stylesheet carries the scale classes', () => {
    const css = generate(SAMPLE).find(file => file.path === 'web/brands.css')?.content;
    expect(String(css)).toContain('.ir-gap-4{');
  });

  test('each phone target gets every scale as a typed list', () => {
    const files = new Map(phoneFiles(SAMPLE).map(file => [file.path, String(file.content)]));
    expect(files.get('swift/Scales.swift')).toContain('public enum ScaleSpace: String, CaseIterable');
    expect(files.get('swift/Scales.swift')).toContain('case step4 = "4"');
    expect(files.get('maui/Scales.cs')).toContain('public static class Space');
    expect(files.get('maui/Scales.cs')).toContain('public const string Step4 = "4";');
    expect(files.get('laravel/Scales.php')).toContain('enum ScaleSpace: string');
    expect(files.get('laravel/Scales.php')).toContain("case Step4 = '4';");
  });
});

describe('an edge in the tone (#340)', () => {
  test('stays in the tone under a pointer and pressed', () => {
    const css = String(generate(SAMPLE).find(file => file.path === 'web/brands.css')?.content);
    expect(css).toContain(':is(.ir-frame-button,.ir\\:ir-frame-button).ir-outline-tone{--ir-button-hover-border-color:var(--edge-tone);--ir-button-press-border-color:var(--edge-tone)}');
    expect(css).toContain('.ir-outline-tone{border-color:var(--edge-tone)');
    // A named tone holds in every state, since the brand's hover words take its place on the label.
    expect(css).toMatch(/\.ir-outline-tone\.ir-tone-danger\{border-color:var\(--color-danger\)[^}]*--ir-button-hover-border-color:var\(--color-danger\)/);
  });
});
