import { setAttr, truth, type Behaviour } from './behaviour.ts';

/**
 * `mark-busy`: `aria-busy` on the atom's control while `busy` is true, and no attribute while it is not. For what is still
 * shown while newer contents are on their way, such as the rows of a list while its next page loads.
 */
export const behaviour: Behaviour = {
  name: 'mark-busy',
  attach(context) {
    return {
      update: reads => setAttr(context.control(), 'aria-busy', truth(reads['busy']) ? 'true' : undefined),
      detach: () => setAttr(context.control(), 'aria-busy', undefined),
    };
  },
};
