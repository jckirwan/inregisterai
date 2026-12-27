import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { applyOverlay, check } from '../src/index.ts';
import { ROOT, SAMPLE, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

const made: string[] = [];
afterAll(() => made.forEach(folder => rmSync(folder, { recursive: true, force: true })));

const folderWith = (file: string, text: string): string => {
  const root = mkdtempSync(join(tmpdir(), 'mocks-'));
  made.push(root);
  cpSync(join(ROOT, 'definition'), root, { recursive: true });
  writeFileSync(join(root, 'contract', 'mock', file), text);
  return root;
};

const overlaid = (mock: Record<string, unknown>) => applyOverlay(SAMPLE, { contract: { mock } }, 'test.json');
const found = (mock: Record<string, unknown>) => check(overlaid(mock)).filter(problem => problem.code === 'IR686');

describe('canned answers (IR686)', () => {
  test(
    'the sample’s own answers are read and fit',
    () => {
      expect(Object.keys(SAMPLE.mocks ?? {}).sort()).toEqual(['plans.list', 'signup.start', 'team.invite', 'team.list']);
      expect(codes(check(SAMPLE))).not.toContain('IR686');
    },
    WHOLE_CHECK_LIMIT,
  );

  test(
    'an answer that does not fit what the call returns says where',
    () => {
      const [problem] = found({ 'team.list': [{ id: 'p1', name: 'Ana', role: 'chief' }] });
      expect(problem?.message).toContain('team.list');
      expect(problem?.message).toContain('answer[0].role');
      expect(problem?.where).toBe('contract/mock/team.list.json');
    },
    WHOLE_CHECK_LIMIT,
  );

  test(
    'an answer for a call that is not there',
    () => expect(found({ 'team.lists': [] })[0]?.fix).toContain('team.list.json'),
    WHOLE_CHECK_LIMIT,
  );

  test('a file that is not JSON is reported, not thrown', () => {
    const loaded = loadDefinition(folderWith('team.list.json', '[{'));
    expect(loaded.loadProblems.join('\n')).toContain('contract/mock/team.list.json is not JSON');
  });
});
