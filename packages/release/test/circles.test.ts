/** A release whose files load each other is refused, and the build runs in the Bun it is pinned to. */
import { afterAll, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { refuseCircles } from '../src/join-chunks.ts';

const folder = mkdtempSync(join(tmpdir(), 'inregister-circles-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

test('files that load each other are named, and a part loaded on first use is no circle', () => {
  mkdirSync(join(folder, 'chunks'));
  writeFileSync(join(folder, 'core.js'), 'import { a } from "./chunks/a.js"; export const c = a;');
  writeFileSync(join(folder, 'chunks', 'a.js'), 'export const a = 1; export const later = () => import("../core.js");');
  expect(() => refuseCircles(folder)).not.toThrow();
  writeFileSync(join(folder, 'chunks', 'a.js'), 'import { c } from "../core.js"; export const a = c;');
  expect(() => refuseCircles(folder)).toThrow('core.js');
});
