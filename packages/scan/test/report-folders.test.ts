import { describe, expect, test } from 'bun:test';
import { renderReport } from '../src/report.ts';
import type { FolderRow } from '../src/report.ts';
import { FINDING_KINDS } from '../src/types.ts';
import type { FindingKind, ScanDetail } from '../src/types.ts';

const ZERO = Object.fromEntries(FINDING_KINDS.map(kind => [kind, 0])) as Record<FindingKind, number>;

const DETAIL: ScanDetail = {
  folder: 'app',
  filesRead: 2,
  coverage: { read: [], lowConfidence: [], skipped: [] },
  findings: [],
  counts: ZERO,
  fromSharedList: 0,
  colours: { distinct: 0, nearIdenticalGroups: 0 },
  sharedUses: 0,
  builtByHand: 0,
  buttons: [],
  colourGroups: [],
  copies: [],
};

function row(folder: string, controls: number): FolderRow {
  return { folder, counts: { ...ZERO, 'hand-rolled-control': controls }, total: controls };
}

describe('findings by folder', () => {
  test('the table lists folders in the order given, with scoped headers', () => {
    const html = renderReport(DETAIL, { generatedOn: 'today', folders: [row('big', 9), row('small', 2)] });
    const body = html.slice(html.indexOf('<table class="folders">'), html.indexOf('</table>'));
    expect(body.indexOf('>big<')).toBeLessThan(body.indexOf('>small<'));
    expect(body).toContain('<caption');
    const headers = body.match(/<th(?=[\s>])[^>]*>/g) ?? [];
    expect(headers.length).toBeGreaterThan(0);
    for (const header of headers) expect(header).toMatch(/scope="(col|row)"/);
  });
  test('no folders, no table', () => {
    expect(renderReport(DETAIL, { generatedOn: 'today' })).not.toContain('<table');
    expect(renderReport(DETAIL, { generatedOn: 'today', folders: [] })).not.toContain('<table');
  });
});
