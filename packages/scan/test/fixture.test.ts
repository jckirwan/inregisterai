import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadConfig } from '../src/config.ts';
import { scanInDetail } from '../src/scan.ts';

/** A made-up React codebase with its own component package, an RTK Query slice, a token file and scaffolds. */
const APP = join(import.meta.dir, 'fixtures', 'generic-react', 'app');
const config = loadConfig(join(APP, 'drift-scan.config.json'), { definition: null, cwd: APP });
const detail = scanInDetail(APP, [], { config });

function insteadOf(start: string): string[] {
  return detail.findings.filter(finding => finding.what.startsWith(start)).map(finding => finding.instead);
}

describe('fixture: generic React app', () => {
  test('the share is worked out from what is imported from the library', () => {
    // Heading, PlanCard and Button come from @acme/ui. A raw button and two raw inputs are built by hand.
    expect(detail.sharedUses).toBe(3);
    expect(detail.builtByHand).toBe(3);
    expect(detail.fromSharedList).toBe(0.5);
  });

  test('advice names the export and its import path', () => {
    expect(insteadOf('A button built by hand')).toEqual(['Use Button from @acme/ui.']);
    expect(insteadOf('A text input built by hand')).toEqual(['Use Input from @acme/ui.', 'Use Input from @acme/ui.']);
  });

  test('the slice file is the API layer, and a call to its endpoint is told the hook', () => {
    const calls = detail.findings.filter(finding => finding.kind === 'hand-written-call');
    expect(calls.map(finding => finding.file)).toEqual(['plugins/billing/src/InvoiceScreen.tsx']);
    expect(calls.map(finding => finding.instead)).toEqual(['Use usePayInvoiceMutation from your API layer.']);
  });

  test('colours: no var() fallback findings, and the nearest token is named', () => {
    expect(detail.findings.filter(finding => finding.kind === 'typed-in-colour').map(finding => `${finding.what} ${finding.instead}`)).toEqual([
      'A colour typed in: #0f776e. Use the token --color-primary. It is the closest one in your token files.',
    ]);
  });

  test('no likely copies among scaffolds, and there would be without the scaffold list', () => {
    expect(detail.counts['likely-copy']).toBe(0);
    expect(scanInDetail(APP, [], { config: { ...config, scaffolds: [] } }).counts['likely-copy']).toBeGreaterThan(0);
  });

  test('no gap for the htmlFor pair or the hidden input, no card for bg-card, no words for t() fallbacks', () => {
    expect(detail.counts['accessibility-gap']).toBe(0);
    expect(detail.findings.some(finding => finding.what.startsWith('A card'))).toBe(false);
    expect(detail.counts['typed-in-words']).toBe(0);
  });

  test('tests and stories are not read', () => {
    expect(detail.filesRead).toBe(6);
    expect(detail.findings.some(finding => finding.file.includes('__tests__') || finding.file.includes('.stories.'))).toBe(false);
  });

  test('nothing in the findings names InRegisterAi or its parts', () => {
    for (const finding of detail.findings) expect(`${finding.what} ${finding.instead}`).not.toMatch(/InRegister|block|definition|brand files|contract/i);
  });
});
