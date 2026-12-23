/**
 * Whether the steps after an action may run (0093). The contract layer always answers, so a run that ends is not yet a run
 * that worked: what it answers says which. Only `done` goes on. A host with no contract layer hands back anything else, and
 * then a run that ends without failing has worked.
 */
export function worked(outcome: unknown): boolean {
  if (typeof outcome !== 'object' || outcome === null) return true;
  const { action, status } = outcome as { readonly action?: unknown; readonly status?: unknown };
  return typeof action !== 'string' || typeof status !== 'string' || status === 'done';
}
