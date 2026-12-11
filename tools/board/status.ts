// Moves the issues a pull request closes to the right column of the project board.
// Run by .github/workflows/board.yml. See issue #15.
//
// It never runs code from the pull request: it reads the pull request event and
// talks to the GitHub GraphQL API, nothing else.

export type Status = 'In Code Review' | 'In Progress';

export interface PullRequestEvent {
  action: string;
  pull_request: { node_id: string; number: number; draft: boolean; merged: boolean; author_association: string };
}

export type Graphql = (query: string, variables: Record<string, unknown>) => Promise<any>;

/** People with write access. A pull request from anyone else could name any issue in "Closes #N", so it moves nothing. */
const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);

/** Which column a pull request event sends its linked issues to, or null for none. Merged is left to the board's built-in Done rule. */
export function targetStatus(event: PullRequestEvent): Status | null {
  const { action, pull_request: pr } = event;
  if (!TRUSTED.has(pr.author_association)) return null;
  if (action === 'closed') return pr.merged ? null : 'In Progress';
  if (action === 'converted_to_draft') return 'In Progress';
  if (['opened', 'reopened', 'ready_for_review', 'edited'].includes(action)) {
    return pr.draft ? 'In Progress' : 'In Code Review';
  }
  return null;
}

const BOARD = `query($owner: String!, $number: Int!) {
  user(login: $owner) { projectV2(number: $number) { id
    field(name: "Status") { ... on ProjectV2SingleSelectField { id options { id name } } } } } }`;

const LINKED = `query($id: ID!) { node(id: $id) { ... on PullRequest {
  closingIssuesReferences(first: 25) { nodes { id number repository { nameWithOwner }
    projectItems(first: 50) { nodes { id project { id } } } } } } } }`;

const ADD = `mutation($projectId: ID!, $contentId: ID!) {
  addProjectV2ItemById(input: { projectId: $projectId, contentId: $contentId }) { item { id } } }`;

const SET = `mutation($projectId: ID!, $itemId: ID!, $fieldId: ID!, $optionId: String!) {
  updateProjectV2ItemFieldValue(input: { projectId: $projectId, itemId: $itemId, fieldId: $fieldId,
    value: { singleSelectOptionId: $optionId } }) { projectV2Item { id } } }`;

/** Moves every issue the pull request closes to the named column, adding it to the board first if needed. Returns one line per issue. */
export async function moveLinkedIssues(
  graphql: Graphql,
  target: { owner: string; projectNumber: number; pullRequestId: string; repository: string; status: Status },
): Promise<string[]> {
  const board = await graphql(BOARD, { owner: target.owner, number: target.projectNumber });
  const project = board?.user?.projectV2;
  if (!project?.field) throw new Error(`Board ${target.projectNumber} of ${target.owner} has no Status field.`);
  const options: { id: string; name: string }[] = project.field.options;
  const option = options.find((o) => o.name === target.status);
  if (!option) {
    throw new Error(
      `The board has no "${target.status}" column. Its columns are: ${options.map((o) => o.name).join(', ')}.`,
    );
  }

  const linked = await graphql(LINKED, { id: target.pullRequestId });
  const issues: {
    id: string;
    number: number;
    repository: { nameWithOwner: string };
    projectItems: { nodes: { id: string; project: { id: string } }[] };
  }[] =
    linked?.node?.closingIssuesReferences?.nodes ?? [];
  if (issues.length === 0) return ['This pull request closes no issue, so no card moves.'];

  const lines: string[] = [];
  for (const issue of issues) {
    if (issue.repository.nameWithOwner !== target.repository) {
      lines.push(`${issue.repository.nameWithOwner}#${issue.number} is in another repository, so it was left alone.`);
      continue;
    }
    let itemId = issue.projectItems.nodes.find((item) => item.project.id === project.id)?.id;
    if (!itemId) {
      const added = await graphql(ADD, { projectId: project.id, contentId: issue.id });
      itemId = added.addProjectV2ItemById.item.id as string;
    }
    await graphql(SET, { projectId: project.id, itemId, fieldId: project.field.id, optionId: option.id });
    lines.push(`#${issue.number} moved to ${target.status}.`);
  }
  return lines;
}

async function main(): Promise<void> {
  const token = process.env.PROJECT_TOKEN;
  if (!token) {
    console.log('::notice::PROJECT_TOKEN is not set, so the board was not updated.');
    return;
  }
  const event = (await Bun.file(process.env.GITHUB_EVENT_PATH ?? '').json()) as PullRequestEvent;
  const status = targetStatus(event);
  if (!status) {
    console.log(`Nothing to move for "${event.action}" by ${event.pull_request.author_association}.`);
    return;
  }
  const graphql: Graphql = async (query, variables) => {
    const response = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { authorization: `bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
    const body = (await response.json()) as { data?: unknown; errors?: { message: string }[] };
    if (!response.ok || body.errors) {
      throw new Error(`GitHub API: ${body.errors?.map((e) => e.message).join('; ') ?? response.status}`);
    }
    return body.data;
  };
  const lines = await moveLinkedIssues(graphql, {
    owner: process.env.BOARD_OWNER ?? '',
    projectNumber: Number(process.env.BOARD_NUMBER),
    pullRequestId: event.pull_request.node_id,
    repository: process.env.GITHUB_REPOSITORY ?? '',
    status,
  });
  for (const line of lines) console.log(line);
}

if (import.meta.main) await main();
