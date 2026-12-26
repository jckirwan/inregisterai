import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { join } from 'node:path';
import type { Browser, BrowserContext } from 'playwright';
import { loadDefinition } from '@inregister/definition';
import { brandStylesheet } from '../../generate/src/web.ts';
import { layerRootSettings } from '../src/brand-layer.ts';
import { chromium } from '../../../tools/browser/playwright.ts';

setDefaultTimeout(60_000);

const CSS = brandStylesheet(loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition')));
const LIGHT = '#FFFFFF';
const DARK = '#101522';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser.close();
});

interface Scene {
  readonly reader: 'light' | 'dark';
  readonly print?: boolean;
  readonly scripts?: boolean;
  readonly css?: string;
}

/** The page's surface as each element marked `id` has it, and each shadow root's host and the elements in it. */
async function surfaces(html: string, scene: Scene): Promise<Record<string, string>> {
  const context: BrowserContext = await browser.newContext({ colorScheme: scene.reader, javaScriptEnabled: scene.scripts ?? true });
  try {
    const page = await context.newPage();
    const css = scene.css ?? CSS;
    await page.setContent(`<!DOCTYPE html>${html.replace('</head>', `<style>${css}</style></head>`).replaceAll('<template shadowrootmode="open">', `<template shadowrootmode="open"><style>${css}</style>`)}`);
    if (scene.print) await page.emulateMedia({ media: 'print', colorScheme: scene.reader });
    return await page.evaluate(() => {
      const out: Record<string, string> = {};
      const read = (within: Document | ShadowRoot): void => {
        for (const one of within.querySelectorAll('[id]')) {
          out[one.id] = getComputedStyle(one).getPropertyValue('--color-surface').trim();
          if (one.shadowRoot !== null) read(one.shadowRoot);
        }
      };
      read(document);
      out['root'] = getComputedStyle(document.documentElement).getPropertyValue('--color-surface').trim();
      out['scheme'] = getComputedStyle(document.documentElement).colorScheme;
      return out;
    });
  } finally {
    await context.close();
  }
}

/** A custom property keeps the `var()` it was written with resolved, so a palette colour reads as its value. */
const same = (value: string | undefined): string => (value ?? '').toUpperCase();

const doc = (root: string, body: string): string => `<html ${root}><head></head><body>${body}</body></html>`;
const part = (id: string, attributes: string, inside: string): string => `<div id="${id}" ${attributes}><template shadowrootmode="open">${inside}</template></div>`;

describe('the dark side in a browser (0130)', () => {
  test('the reader decides where nothing holds a side, with and without scripts', async () => {
    for (const scripts of [true, false]) {
      const light = await surfaces(doc('', '<div id="s" data-brand="a"></div>'), { reader: 'light', scripts });
      expect([same(light['root']), same(light['s'])]).toEqual([LIGHT, LIGHT]);
      const dark = await surfaces(doc('', '<div id="s" data-brand="a"></div>'), { reader: 'dark', scripts });
      expect([same(dark['root']), same(dark['s']), dark['scheme']]).toEqual([DARK, DARK, 'dark']);
    }
  });

  test('a brand with no side looks the same for everyone, also inside a dark page', async () => {
    const body = '<div id="b" data-brand="b"></div>';
    const light = await surfaces(doc('', body), { reader: 'light' });
    const dark = await surfaces(doc('', body), { reader: 'dark' });
    expect(dark['b']).toBe(light['b'] as string);
  });

  test('held on the root, a side wins over the reader, both ways', async () => {
    const body = '<div id="s" data-brand="a"></div>';
    const light = await surfaces(doc('data-color-scheme="light"', body), { reader: 'dark' });
    expect([same(light['root']), same(light['s'])]).toEqual([LIGHT, LIGHT]);
    const dark = await surfaces(doc('data-color-scheme="dark"', body), { reader: 'light' });
    expect([same(dark['root']), same(dark['s']), dark['scheme']]).toEqual([DARK, DARK, 'dark']);
  });

  test('held on a part\'s host, against the reader and against the page', async () => {
    const inside = '<div id="in" data-brand="a"></div>';
    const hosts = (held: string): string => part('host', `data-brand="a" data-color-scheme="${held}"`, inside) + part('bare', `data-color-scheme="${held}"`, '<div id="bare-in"></div>');
    for (const [root, reader] of [['', 'dark'], ['data-color-scheme="dark"', 'light'], ['data-color-scheme="dark"', 'dark']] as const) {
      const got = await surfaces(doc(root, hosts('light')), { reader });
      expect([same(got['host']), same(got['in']), same(got['bare'])]).toEqual([LIGHT, LIGHT, LIGHT]);
    }
    for (const [root, reader] of [['', 'light'], ['data-color-scheme="light"', 'dark'], ['data-color-scheme="light"', 'light']] as const) {
      const got = await surfaces(doc(root, hosts('dark')), { reader });
      expect([same(got['host']), same(got['in']), same(got['bare'])]).toEqual([DARK, DARK, DARK]);
    }
  });

  test('a part that says nothing follows the reader', async () => {
    const html = doc('', part('host', '', '<div id="in" data-brand="a"></div>'));
    expect(same((await surfaces(html, { reader: 'dark' }))['in'])).toBe(DARK);
    expect(same((await surfaces(html, { reader: 'light' }))['in'])).toBe(LIGHT);
  });

  test('print is never dark', async () => {
    const got = await surfaces(doc('data-color-scheme="dark"', '<div id="s" data-brand="a"></div>'), { reader: 'dark', print: true });
    expect([same(got['root']), same(got['s'])]).toEqual([LIGHT, LIGHT]);
  });

  test('the sheet as a followed site adopts it, in the product\'s layer, does the same', async () => {
    const got = await surfaces(doc('', '<div id="s" data-brand="a"></div>'), { reader: 'dark', css: layerRootSettings(CSS) });
    expect(same(got['s'])).toBe(DARK);
    expect(layerRootSettings(CSS)).toContain('@layer inregister {\n:root:not([data-brand]):where(:not([data-color-scheme="light"]))');
  });
});
