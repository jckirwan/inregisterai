export { scan, scanInDetail, looksLikeWords } from './scan.ts';
export { FINDING_KINDS } from './types.ts';
export type { ButtonSeen, Finding, FindingKind, KnownCall, ScanDetail, ScanOptions, ScanResult, SharedEntry } from './types.ts';
export { NEAR_IDENTICAL_DISTANCE, colourDistance, groupColours, parseColour } from './colour.ts';
export type { ColourGroup, ColourMember } from './colour.ts';
export { COPY_THRESHOLD, MIN_WORDS, SHINGLE_SIZE, alikeness } from './copies.ts';
export type { CopyPair } from './copies.ts';
export { renderReport } from './report.ts';
export type { CheckLine, ReportExtras } from './report.ts';
