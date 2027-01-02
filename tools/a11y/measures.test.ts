import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { chromium } from '../browser/playwright.ts';
import { clippedText, helpers, nonText, targetSize } from './measures.mjs';

/** The gate measures what a person sees, and each measure still fails on a real fault. */
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser.close();
});

type Found = { sel: string; what: string };

async function found(html: string, measure: () => unknown): Promise<string[]> {
  const page = await browser.newPage();
  await page.setContent(`<body style="margin:0;background:#fff">${html}</body>`);
  await page.evaluate(helpers);
  const out = (await page.evaluate(measure)) as Found[];
  await page.close();
  return out.map(one => one.what ?? one.sel);
}

const boxed = (edge: string): string => `<div data-ir-field-box style="border:${edge}"><input data-ir-framed style="border:0;background:transparent"></div>`;
const parts = (edge: string): string => `<ir-segment-field><label>Stay</label><div data-ir-segments style="border:${edge}">1</div><input aria-hidden="true" tabindex="-1" style="position:absolute;width:1px;height:1px;border:0;padding:0"></ir-segment-field>`;
const code = (ink: string): string => `<ir-qr-code><svg width="90" height="90" viewBox="0 0 9 9"><rect width="9" height="9" style="fill:#fff"/><path d="M1 1h3v3h-3z" style="fill:${ink}"/></svg></ir-qr-code>`;
const ring = (arc: string): string => `<svg width="90" height="90"><path d="M10 10h60" style="stroke:transparent;fill:none"/><path d="M10 20h60" style="stroke:${arc};fill:none"/></svg>`;
const water = (ink: string): string => `<ir-watermark style="color:#111"><svg aria-hidden="true" width="90" height="90"><defs><pattern id="w" width="40" height="40" patternUnits="userSpaceOnUse"><text y="20" style="fill:${ink}">Draft</text></pattern></defs><rect width="90" height="90" fill="url(#w)"/></svg></ir-watermark>`;
const tracked = (arc: string): string => `<svg width="90" height="90"><path d="M10 10h60" data-ir-track style="stroke:#ddd;fill:none"/><path d="M10 10h30" style="stroke:${arc};fill:none"/></svg>`;
const tiled = (ink: string): string => `<svg width="90" height="90"><defs><pattern id="t" width="40" height="40" patternUnits="userSpaceOnUse"><text y="20" style="fill:${ink}">Draft</text></pattern></defs><rect width="90" height="90" fill="url(#t)"/></svg>`;

test("a brand's size is read as it is drawn, in px, in rem or as a sum", async () => {
  const page = await browser.newPage();
  await page.setContent('<body style="--a: 44px; --b: 2.75rem; --c: calc(2.5rem + 4px)"></body>');
  await page.evaluate(helpers);
  const seen = await page.evaluate("['--a', '--b', '--c'].map(name => window.__px(document.body, name))");
  await page.close();
  expect(seen).toEqual([44, 44, 44]);
});

describe('non-text contrast', () => {
  test('a field in a box is known by the box', async () => {
    expect(await found(boxed('1px solid #000'), nonText)).toEqual([]);
    expect(await found(boxed('1px solid #eee'), nonText)).toEqual(['field boundary (border/fill vs surface)']);
    expect(await found(parts('1px solid #000'), nonText)).toEqual([]);
    expect(await found(parts('1px solid #eee'), nonText)).toEqual(['field boundary (border/fill vs surface)']);
  });

  test('a drawing is measured by what its shapes paint', async () => {
    expect(await found(code('#000'), nonText)).toEqual([]);
    expect(await found(code('#ddd'), nonText)).toEqual(['code ink vs its paper']);
    expect(await found(`<div style="background:#000">${code('#000')}</div>`, nonText)).toEqual([]);
    expect(await found(ring('#000'), nonText)).toEqual([]);
    expect(await found(ring('#ddd'), nonText)).toEqual(['icon stroke']);
    expect(await found(tiled('#555'), nonText)).toEqual([]);
    expect(await found(tiled('#eee'), nonText)).toEqual(['icon fill']);
    expect(await found(water('#eee'), nonText)).toEqual([]);
    expect(await found(water('#555'), nonText)).toEqual(['words over a watermark']);
    expect(await found(tracked('#000'), nonText)).toEqual([]);
    expect(await found(tracked('#eee'), nonText)).toEqual(['icon stroke']);
    expect(await found(tracked('transparent'), nonText)).toEqual(['icon stroke']);
    // A shape that says no paint of its own is the browser's black, and is still measured.
    expect(await found('<div style="background:#000"><svg width="20" height="20"><path d="M0 0h20v20z"/></svg></div>', nonText)).toEqual(['icon fill']);
  });
});

test('the input that only sends a value is no target, and a small one a person can press still is', async () => {
  const hidden = '<input aria-hidden="true" tabindex="-1" style="position:absolute;width:1px;height:1px;border:0;padding:0">';
  expect(await found(hidden + hidden, targetSize)).toEqual([]);
  const small = '<button style="position:absolute;width:10px;height:10px;padding:0;border:0"></button>';
  expect(await found(small + small, targetSize)).toHaveLength(2);
});

test('clipped words are found, and an empty box with a shimmer across it clips nothing', async () => {
  const words = '<div style="overflow:hidden;width:40px;white-space:nowrap">A long line of words</div>';
  expect(await found(words, clippedText)).toHaveLength(1);
  const shimmer = '<style>.s{position:relative;overflow:hidden;width:40px;height:20px}.s::after{content:"";position:absolute;inset:0;transform:translateX(100%)}</style><div class="s"></div>';
  expect(await found(shimmer, clippedText)).toEqual([]);
});
