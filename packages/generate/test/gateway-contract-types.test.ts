/** The generated `GATEWAY_CONTRACT` type-checks where a site gives it to `createGateway`, as docs/sign-in.md shows (0060). */
import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDefinition } from '../../definition/src/index.ts';
import { applyOverlay } from '../../check/src/index.ts';
import { contractFiles } from '../src/contract.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');

/** Every shape a gateway's contract holds: methods, sources, a read by name, lists in a schema and a page that needs a visitor. */
const definition = applyOverlay(loadDefinition(join(ROOT, 'definition')), {
  entries: [{ name: 'me-page', level: 'page', purpose: 'Mine.', route: '/me', needs: 'signed-in', data: { me: { call: 'account.me' } }, composes: [] } as never],
  contract: {
    apis: {
      cms: { purpose: 'Content.', base: { $setting: 'cms.url' }, session: { source: 'site-token', token: { $secret: 'cms.token' } } },
      account: { purpose: 'Ours.', base: { $setting: 'account.url' }, headers: { 'x-team': { $secret: 'team' } }, session: { source: 'visitor-session' } },
    },
    calls: {
      'cms.pages': { purpose: 'Pages.', backend: { method: 'GET', path: '/pages/{id}', api: 'cms' }, takes: { type: 'object', properties: { id: { type: 'string' }, kind: { type: 'string', enum: ['a', 'b'] } }, required: ['id'] }, fixed: { size: 5, only: ['id'] }, returns: { type: 'object' } },
      'account.me': { purpose: 'Me.', backend: { api: 'account', reads: true }, returns: { type: 'array', items: { type: 'string' } } },
    },
  },
}, 'test.json');

test('it is taken by createGateway with no cast', () => {
  // Inside the repository, so the gateway's own imports resolve as they do in a site's install.
  const at = mkdtempSync(join(ROOT, 'packages', 'generate', '.gateway-types-'));
  try {
    mkdirSync(join(at, 'contract'));
    for (const file of contractFiles(definition)) writeFileSync(join(at, file.path), file.content);
    writeFileSync(join(at, 'site.ts'), "import { createGateway } from '../../gateway/src/index.ts';\nimport { GATEWAY_CONTRACT } from './contract/gateway.ts';\nexport const gateway = createGateway({ contract: GATEWAY_CONTRACT, clientOf: () => 'one' });\n");
    writeFileSync(join(at, 'tsconfig.json'), JSON.stringify({ extends: '../../../tsconfig.base.json', include: ['site.ts'] }));
    const run = Bun.spawnSync([join(ROOT, 'node_modules', '.bin', 'tsc'), '-p', join(at, 'tsconfig.json')], { stdout: 'pipe', stderr: 'pipe' });
    expect(run.stdout.toString()).toBe('');
    expect(run.exitCode).toBe(0);
  } finally {
    rmSync(at, { recursive: true, force: true });
  }
}, 60_000);
