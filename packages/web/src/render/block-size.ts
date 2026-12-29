/** How large a block's values may be. By itself, so the check of saved HTML brings nothing else into an editor's page. */

/**
 * What one block may be handed where whoever wrote its values is not whoever draws it: a hosted service (0149), and the browser of a person
 * who draws for others (0170). The letters of one text and of all of them, the length of one list, the values in all, and how deep one stands in others.
 */
export const MOST_VALUES = { text: 10_000, letters: 256 * 1024, list: 200, all: 5_000, deep: 100 } as const;

/** Why a block's values are more than that, or nothing. It says no value back. */
export function tooMuch(values: unknown): string | undefined {
  let count = 0;
  let letters = 0;
  const visit = (value: unknown, deep: number): string | undefined => {
    if ((count += 1) > MOST_VALUES.all) return `A block may hold at most ${MOST_VALUES.all} values.`;
    if (typeof value === 'string') {
      if ((letters += value.length) > MOST_VALUES.letters) return `The texts of a block may be at most ${MOST_VALUES.letters} characters.`;
      return value.length > MOST_VALUES.text ? `A text may be at most ${MOST_VALUES.text} characters.` : undefined;
    }
    if (typeof value !== 'object' || value === null) return undefined;
    if (deep >= MOST_VALUES.deep) return `The values of a block may nest at most ${MOST_VALUES.deep} deep.`;
    if (Array.isArray(value) && value.length > MOST_VALUES.list) return `A list may be at most ${MOST_VALUES.list} long.`;
    for (const inner of Object.values(value)) {
      const why = visit(inner, deep + 1);
      if (why !== undefined) return why;
    }
    return undefined;
  };
  return visit(values, 0);
}
