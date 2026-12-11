import { describe, expect, test } from 'bun:test';
import { type Graphql, moveLinkedIssues, targetStatus } from './status';

const pr = (over: Partial<{ draft: boolean; merged: boolean }> = {}) => ({
  node_id: 'PR_1',
  number: 7,
  draft: false,
  merged: false,
  ...over,
});

describe('targetStatus', () => {
  test('an open pull request ready for review moves its issues to In Code Review', () => {
    for (const action of ['opened', 'reopened', 'ready_for_review', 'edited']) {
      expect(targetStatus({ action, pull_request: pr() })).toBe('In Code Review');
    }
  });

  test('a draft pull request keeps its issues In Progress', () => {
    expect(targetStatus({ action: 'opened', pull_request: pr({ draft: true }) })).toBe('In Progress');
    expect(targetStatus({ action: 'converted_to_draft', pull_request: pr({ draft: true }) })).toBe('In Progress');
    expect(targetStatus({ action: 'edited', pull_request: pr({ draft: true }) })).toBe('In Progress');
  });

  test('a pull request closed without merging puts its issues back In Progress', () => {
    expect(targetStatus({ action: 'closed', pull_request: pr() })).toBe('In Progress');
  });

  test('a merged pull request is left to the built-in Done rule', () => {
    expect(targetStatus({ action: 'closed', pull_request: pr({ merged: true }) })).toBeNull();
  });

  test('other events move nothing', () => {
    expect(targetStatus({ action: 'synchronize', pull_request: pr() })).toBeNull();
    expect(targetStatus({ action: 'labeled', pull_request: pr() })).toBeNull();
  });
});

/** A stand-in for the GitHub GraphQL API: answers by which query it is sent, and records every call. */
function fakeGithub(opts: {
  options?: string[];
  issues: { id: string; number: number; boardItem?: string }[];
}) {
  const calls: { query: string; variables: Record<string, unknown> }[] = [];
  const options = (opts.options ?? ['Blocked', 'Todo', 'In Progress', 'In Code Review', 'Done']).map((name, i) => ({
    id: `OPT_${i}`,
    name,
  }));
  const graphql: Graphql = async (query, variables) => {
    calls.push({ query, variables });
    if (query.includes('projectV2(number')) {
      return { user: { projectV2: { id: 'PROJ', field: { id: 'FIELD', options } } } };
    }
    if (query.includes('closingIssuesReferences')) {
      return {
        node: {
          closingIssuesReferences: {
            nodes: opts.issues.map((issue) => ({
              id: issue.id,
              number: issue.number,
              projectItems: {
                nodes: issue.boardItem
                  ? [
                      { id: 'OTHER_ITEM', project: { id: 'OTHER_PROJ' } },
                      { id: issue.boardItem, project: { id: 'PROJ' } },
                    ]
                  : [],
              },
            })),
          },
        },
      };
    }
    if (query.includes('addProjectV2ItemById')) {
      return { addProjectV2ItemById: { item: { id: `NEW_${variables.contentId}` } } };
    }
    if (query.includes('updateProjectV2ItemFieldValue')) {
      return { updateProjectV2ItemFieldValue: { projectV2Item: { id: variables.itemId } } };
    }
    throw new Error(`unexpected query: ${query}`);
  };
  const updates = () =>
    calls
      .filter((c) => c.query.includes('updateProjectV2ItemFieldValue'))
      .map((c) => ({ item: c.variables.itemId, option: c.variables.optionId }));
  const adds = () => calls.filter((c) => c.query.includes('addProjectV2ItemById')).map((c) => c.variables.contentId);
  return { graphql, updates, adds };
}

const target = { owner: 'someone', projectNumber: 3, pullRequestId: 'PR_1' };

describe('moveLinkedIssues', () => {
  test('sets the status of each linked issue already on the board, by column name', async () => {
    const gh = fakeGithub({
      issues: [
        { id: 'I_10', number: 10, boardItem: 'ITEM_10' },
        { id: 'I_12', number: 12, boardItem: 'ITEM_12' },
      ],
    });
    const lines = await moveLinkedIssues(gh.graphql, { ...target, status: 'In Code Review' });
    expect(gh.updates()).toEqual([
      { item: 'ITEM_10', option: 'OPT_3' },
      { item: 'ITEM_12', option: 'OPT_3' },
    ]);
    expect(gh.adds()).toEqual([]);
    expect(lines).toEqual(['#10 moved to In Code Review.', '#12 moved to In Code Review.']);
  });

  test('adds a linked issue to the board first when it is not on it', async () => {
    const gh = fakeGithub({ issues: [{ id: 'I_20', number: 20 }] });
    await moveLinkedIssues(gh.graphql, { ...target, status: 'In Progress' });
    expect(gh.adds()).toEqual(['I_20']);
    expect(gh.updates()).toEqual([{ item: 'NEW_I_20', option: 'OPT_2' }]);
  });

  test('says so and changes nothing when the pull request closes no issue', async () => {
    const gh = fakeGithub({ issues: [] });
    const lines = await moveLinkedIssues(gh.graphql, { ...target, status: 'In Code Review' });
    expect(lines).toEqual(['This pull request closes no issue, so no card moves.']);
    expect(gh.updates()).toEqual([]);
  });

  test('fails loudly when the board has no column with that name', async () => {
    const gh = fakeGithub({ options: ['Todo', 'Done'], issues: [{ id: 'I_10', number: 10, boardItem: 'ITEM_10' }] });
    await expect(moveLinkedIssues(gh.graphql, { ...target, status: 'In Code Review' })).rejects.toThrow(
      'The board has no "In Code Review" column. Its columns are: Todo, Done.',
    );
    expect(gh.updates()).toEqual([]);
  });
});
