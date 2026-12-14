import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { canonicalAttr, hasEvent, isBound, isControlFlowAttr, isWrapperTag } from '../src/ecosystems.ts';
import { maskHoles } from '../src/tolerant.ts';
import { renderMarkdown } from '../src/markdown.ts';
import { scanInDetail } from '../src/index.ts';

const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function scanFiles(files: Readonly<Record<string, string>>) {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-scan-'));
  made.push(folder);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
  return scanInDetail(folder, []);
}

const shape = (name: string, attrs: Record<string, string | null>) => ({
  name,
  attrs: Object.entries(attrs).map(([key, value]) => ({ name: key, value, kind: value === null ? ('none' as const) : ('text' as const) })),
});

describe('the table of events and bindings', () => {
  test('every spelling of a click is a click', () => {
    for (const name of ['onclick', 'onClick', '@click', '@click.prevent', 'v-on:click', '(click)', 'on:click', 'on:click|once', 'x-on:click.away', 'wire:click', 'wire:click.prevent', 'phx-click', '@onclick', 'hx-on:click', 'ng-click']) {
      expect([name, hasEvent(shape('div', { [name]: 'go' }), 'click')]).toEqual([name, true]);
    }
  });

  test('every spelling of a key event is a key event, and a click is not one', () => {
    for (const name of ['onkeydown', 'onKeyUp', '@keydown.enter', 'v-on:keyup', '(keydown.enter)', 'on:keydown', 'x-on:keydown.enter', 'wire:keydown.enter', 'phx-keydown', 'phx-window-keyup']) {
      expect([name, hasEvent(shape('div', { [name]: 'go' }), 'key')]).toEqual([name, true]);
    }
    expect(hasEvent(shape('div', { '(click)': 'go()' }), 'key')).toBe(false);
  });

  test('htmx fires on click unless its trigger says otherwise', () => {
    expect(hasEvent(shape('div', { 'hx-get': '/a' }), 'click')).toBe(true);
    expect(hasEvent(shape('div', { 'hx-get': '/a', 'hx-trigger': 'load' }), 'click')).toBe(false);
    expect(hasEvent(shape('div', { 'hx-post': '/a', 'hx-trigger': 'click, keyup' }), 'key')).toBe(true);
  });

  test('Stimulus names the event, or leaves it as a click', () => {
    expect(hasEvent(shape('div', { 'data-action': 'click->menu#open' }), 'click')).toBe(true);
    expect(hasEvent(shape('div', { 'data-action': 'menu#open' }), 'click')).toBe(true);
    expect(hasEvent(shape('input', { 'data-action': 'menu#open' }), 'click')).toBe(false);
    expect(hasEvent(shape('div', { 'data-action': 'keydown.enter->menu#open' }), 'key')).toBe(true);
    expect(hasEvent(shape('div', { 'data-action': 'keydown.enter->menu#open' }), 'click')).toBe(false);
  });

  test('a bound attribute is the attribute it binds', () => {
    for (const name of ['[attr.aria-label]', ':aria-label', 'v-bind:aria-label', 'x-bind:aria-label', 'ng-attr-aria-label', '?aria-label', '.aria-label']) {
      expect([name, canonicalAttr(name), isBound(name)]).toEqual([name, 'aria-label', true]);
    }
    expect(isBound('aria-label')).toBe(false);
  });

  test('structure is never a control', () => {
    for (const name of ['*ngIf', '*ngFor', 'v-if', 'v-for', 'x-if', 'x-show', 'x-for', ':if', ':for', 'ng-if']) expect([name, isControlFlowAttr(name)]).toEqual([name, true]);
    for (const name of ['ng-container', 'ng-template', 'ng-content', 'template', 'slot']) expect([name, isWrapperTag(name)]).toEqual([name, true]);
    expect(hasEvent(shape('div', { 'v-if': 'open', '*ngIf': 'open', 'x-show': 'open' }), 'click')).toBe(false);
  });
});

describe('the tolerant reader', () => {
  test('holes become blank space and the text keeps its length and lines', () => {
    const source = '<p>{{ a }}</p>\n{% if x %}\n<b>{# c #}</b>\n<?php echo 1 ?><% y %>';
    const masked = maskHoles(source, ['mustache', 'statement', 'comment', 'php', 'percent']);
    expect(masked.text.length).toBe(source.length);
    expect(masked.text.split('\n').length).toBe(source.split('\n').length);
    expect(masked.text.replace(/\s+/g, '')).toBe('<p></p><b></b>'.replace(/\s+/g, ''));
    expect(masked.unterminated).toBe(0);
  });

  test('Angular and Razor blocks are masked with their closing brace', () => {
    const masked = maskHoles('@if (a) {\n<b>x</b>\n} @else {\n<i>y</i>\n}', ['at']);
    expect(masked.text.replace(/\s+/g, '')).toBe('<b>x</b><i>y</i>');
  });

  test('an attribute value that holds a hole with quotes still reads', () => {
    const detail = scanFiles({ 'a.twig': '<input aria-label="{{ t("name") }}"><div onclick="go()">x</div>' });
    expect(detail.findings.filter(finding => finding.what.includes('with no label'))).toEqual([]);
    expect(detail.findings.some(finding => finding.what.includes('<div> with a click handler'))).toBe(true);
  });

  test('a bound label counts as a label in Vue, which it did not before', () => {
    const detail = scanFiles({ 'a.vue': '<template><input type="text" :aria-label="label" /></template>' });
    expect(detail.findings.filter(finding => finding.what.includes('with no label'))).toEqual([]);
  });

  test('structural tags and attributes add no finding', () => {
    const detail = scanFiles({
      'a.component.html': '<ng-container *ngIf="a"><ng-template #t><ng-content></ng-content></ng-template></ng-container>\n@if (a) {\n<span *ngFor="let x of xs"></span>\n}',
    });
    expect(detail.findings).toEqual([]);
    expect(detail.coverage.lowConfidence).toEqual([]);
  });
});

describe('coverage: a scan never reports a silent zero', () => {
  test('files with no reader are listed as skipped, by ecosystem', () => {
    const detail = scanFiles({ 'page.pug': 'div(onclick="go()") Open', 'page.haml': '%div Open', 'ok.html': '<p></p>' });
    expect(detail.findings).toEqual([]);
    expect(detail.coverage.skipped.map(item => [item.file, item.ecosystem]).sort()).toEqual([
      ['page.haml', 'Haml and Slim'],
      ['page.pug', 'Pug'],
    ]);
    expect(detail.coverage.read).toEqual([{ ecosystem: 'HTML', files: 1 }]);
  });

  test('a file the reader doubts is listed with the reason', () => {
    const detail = scanFiles({ 'a.twig': '<div>{% if x </div>', 'b.html': '<div class="a" <b>' });
    const files = detail.coverage.lowConfidence.map(item => item.file).sort();
    expect(files).toEqual(['a.twig', 'b.html']);
    expect(detail.coverage.lowConfidence.find(item => item.file === 'a.twig')?.reason).toContain('never closed');
    expect(detail.coverage.lowConfidence.find(item => item.file === 'b.html')?.reason).toContain('could not be read');
  });

  test('the Markdown says what was not understood', () => {
    const detail = scanFiles({ 'page.pug': 'div Open' });
    const text = renderMarkdown(detail, 0, { title: 'Drift scan', shared: 'a library', labels: {} as never, generatedOn: 'today' });
    expect(text).toContain('## What was read');
    expect(text).toContain('Not read:');
    expect(text).toContain('page.pug (Pug)');
  });

  test('a plain, clean scan has nothing in either list', () => {
    const detail = scanFiles({ 'a.tsx': 'export const A = () => <p>Hello there</p>;' });
    expect(detail.coverage.lowConfidence).toEqual([]);
    expect(detail.coverage.skipped).toEqual([]);
  });
});
