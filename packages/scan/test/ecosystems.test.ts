import { describe, expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { scanInDetail } from '../src/index.ts';
import type { SharedEntry } from '../src/index.ts';

/**
 * The same five controls, written in each ecosystem's own syntax, must give the same findings.
 * The expected list is what the React sample gives, written out by hand.
 */
const ROOT = join(import.meta.dir, 'fixtures', 'ecosystems');
const SHARED: readonly SharedEntry[] = [
  { name: 'button', purpose: 'Starts an action when pressed.', level: 'atom' },
  { name: 'text-field', purpose: 'One line of typed input.', level: 'atom' },
];

const EXPECTED = [
  'accessibility-gap|A <input> with no label. A screen reader cannot say what it is for.',
  'accessibility-gap|A click handler on a <div>. It cannot be reached or pressed with a keyboard.',
  'hand-rolled-control|A button built by hand: <button>.',
  'hand-rolled-control|A button built by hand: <div> with a click handler.',
  'hand-rolled-control|A button built by hand: <div> with a click handler.',
  'hand-rolled-control|A text input built by hand.',
  'hand-rolled-control|A text input built by hand.',
  'typed-in-words|Words typed into the screen: "Open".',
  'typed-in-words|Words typed into the screen: "Press".',
  'typed-in-words|Words typed into the screen: "Save".',
];

const SAMPLES = readdirSync(ROOT, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => entry.name)
  .sort();

function findingsOf(sample: string): string[] {
  const detail = scanInDetail(join(ROOT, sample), SHARED);
  return detail.findings.map(finding => `${finding.kind}|${finding.what}`).sort();
}

describe('every ecosystem gives the same answer for the same controls', () => {
  test('there is a sample for each ecosystem', () => {
    expect(SAMPLES).toEqual([
      'angular', 'angular-inline', 'astro', 'blade', 'blazor', 'ejs', 'erb', 'handlebars', 'heex', 'html', 'htmx',
      'jinja', 'liquid', 'lit', 'nunjucks', 'php', 'razor', 'react', 'stimulus', 'svelte', 'twig', 'vue',
    ]);
  });

  for (const sample of SAMPLES) {
    test(sample, () => {
      expect(findingsOf(sample)).toEqual(EXPECTED);
    });
  }
});
