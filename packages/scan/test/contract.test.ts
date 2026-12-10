import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EMPTY_CONFIG } from '../src/config.ts';
import type { ResolvedConfig } from '../src/config.ts';
import { isApiLayer, readRtkEndpoints } from '../src/contract.ts';
import { scanInDetail } from '../src/scan.ts';
import type { ScanDetail } from '../src/types.ts';

const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const MARKERS = ['.injectEndpoints(', 'createApi('];

function scanApp(files: Readonly<Record<string, string>>, contract: Partial<ResolvedConfig['contract']> = {}): ScanDetail {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-contract-'));
  made.push(folder);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(folder, name, '..'), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
  return scanInDetail(folder, [], { config: { ...EMPTY_CONFIG, contract: { ...EMPTY_CONFIG.contract, markers: MARKERS, ...contract } } });
}

const SLICE = `import { baseApi } from './baseApi';

export const plansApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    getPlans: builder.query<Plan[], void>({
      query: () => '/plans',
    }),
    getPlan: builder.query<Plan, string>({
      query: id => \`/plans/\${id}\`,
    }),
    invite: builder.mutation<void, Invite>({
      query: body => ({ url: '/team/invite', method: 'PUT', body }),
    }),
    listTeams: builder.query<Team[], void>({
      query: () => 'teams?active=1',
    }),
    removeSeat: builder.mutation({
      query: id => ({ url: \`seats/\${id}\` }),
    }),
  }),
});

export async function warmUp() {
  await fetch('/plans');
}
`;

describe('API layer', () => {
  test('a file holding a marker is the API layer', () => {
    expect(isApiLayer(SLICE, MARKERS)).toBe(true);
    expect(isApiLayer('fetch("/x")', MARKERS)).toBe(false);
  });

  test('RTK endpoints are read with method, path and hook', () => {
    expect(readRtkEndpoints(SLICE)).toEqual([
      { name: 'getPlans', method: 'GET', path: '/plans', hook: 'useGetPlansQuery' },
      { name: 'getPlan', method: 'GET', path: '/plans/*', hook: 'useGetPlanQuery' },
      { name: 'invite', method: 'PUT', path: '/team/invite', hook: 'useInviteMutation' },
      { name: 'listTeams', method: 'GET', path: '/teams', hook: 'useListTeamsQuery' },
      { name: 'removeSeat', method: 'POST', path: '/seats/*', hook: 'useRemoveSeatMutation' },
    ]);
  });

  test('marker files make no call findings and no copies', () => {
    const detail = scanApp({ 'api/plans.ts': SLICE, 'api/plans-copy.ts': SLICE });
    expect(detail.counts['hand-written-call']).toBe(0);
    expect(detail.counts['likely-copy']).toBe(0);
    expect(detail.filesRead).toBe(2);
  });

  test('a hand-written call to an endpoint is told its hook, wherever the files sit', () => {
    const detail = scanApp({
      'a/Screen.tsx': `export function Screen() {\n  useEffect(() => { fetch('/api/plans/42?x=1'); fetch(\`/team/invite\`, { method: 'PUT' }); }, []);\n  return null;\n}\n`,
      'z/plans.ts': SLICE,
    });
    expect(detail.findings.filter(finding => finding.kind === 'hand-written-call').map(finding => finding.instead)).toEqual([
      'Use useGetPlanQuery from your API layer.',
      'Use useInviteMutation from your API layer.',
    ]);
  });

  test('allowCalls silences matching addresses', () => {
    const detail = scanApp(
      { 'Embed.tsx': `export function Embed() {\n  fetch('https://www.youtube.com/oembed?url=x');\n  fetch('http://localhost:3000/__dev/reload');\n  fetch('/api/real');\n  return null;\n}\n` },
      { allowCalls: ['https://www.youtube.com/oembed*', 'http://localhost:*/**'] },
    );
    expect(detail.findings.filter(finding => finding.kind === 'hand-written-call').map(finding => finding.what)).toEqual([
      'A backend call written by hand with fetch: GET /api/real.',
    ]);
  });
});
