import type { KeyedFinding } from './keys.ts';
import { FINDING_KINDS } from './types.ts';
import type { FindingKind } from './types.ts';

/** The scanner's version, stamped in by the npm build. From source it reads `dev`. */
declare const SCAN_VERSION: string | undefined;
export const SCAN_VERSION_TEXT: string = typeof SCAN_VERSION === 'undefined' ? 'dev' : SCAN_VERSION;

/** SARIF 2.1.0, so code-scanning tools can show findings inline. The key is the fingerprint, so a moved finding is still the same one. */
export function renderSarif(findings: readonly KeyedFinding[], labels: Readonly<Record<FindingKind, string>>, tool: { readonly name: string; readonly version: string }): object {
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: tool.name,
            version: tool.version,
            rules: FINDING_KINDS.map(kind => ({ id: kind, name: kind, shortDescription: { text: labels[kind] } })),
          },
        },
        results: findings.map(finding => ({
          ruleId: finding.kind,
          level: 'warning',
          message: { text: `${finding.what} ${finding.instead}` },
          locations: [{ physicalLocation: { artifactLocation: { uri: finding.file }, region: { startLine: finding.line } } }],
          partialFingerprints: { 'inregisteraiKey/v1': finding.key },
        })),
      },
    ],
  };
}
