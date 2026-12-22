import { SHIPPED_HELPERS, validate } from '@inregister/definition';
import type { Definition, Helper } from '@inregister/definition';
import { error } from './problem.ts';
import type { Problem } from './problem.ts';

/**
 * Named helpers. A structure never holds a formula. It names a helper, and the helper's card says what it does.
 *
 * IR310 a bind's `via` names a helper that does not exist (raised in walk.ts)
 * IR311 what a bind hands a helper does not fit what the helper takes (raised in walk.ts)
 * IR312 a helper has no worked cases, so no platform can prove its version is right
 * IR313 a worked case does not fit the helper's own shapes. A case's value of null stands for a value left out, which every
 *       helper must take, so it is not held to `value` (0069)
 * IR317 a bind passes a helper a value that does not fit the helper's `value` (raised in walk.ts)
 * IR318 a helper the product does not ship, so no platform has code to run it (0069)
 * IR320 a helper is asked for a field the items of its list do not have (0074, raised in walk.ts)
 */
/** A group handed to a helper whose value is a list and that takes a group as well (0074). */
const isGroupFor = (helper: Helper, value: unknown): boolean => helper.orGroup === true && typeof value === 'object' && !Array.isArray(value);

export function checkHelpers(definition: Definition): Problem[] {
  const out: Problem[] = [];
  for (const [name, helper] of Object.entries(definition.helpers)) {
    const where = `helpers.json: ${name}`;
    if (!SHIPPED_HELPERS.includes(name)) {
      out.push(
        error(
          'IR318',
          `The helper "${name}" is not one the product ships, so no platform has code to run it and a page that uses it would fail when drawn.`,
          where,
          'Use or combine the helpers the product ships, listed in docs/reference/helpers.md: an arg may be another bind with its own "via". If none fits, ask for a new helper in the product.',
        ),
      );
      continue;
    }
    const cases = Array.isArray(helper.cases) ? helper.cases : [];
    if (cases.length === 0) {
      out.push(
        error(
          'IR312',
          `The helper "${name}" has no worked cases. Without them no platform can prove its version gives the right answers.`,
          where,
          'Add "cases": a list of { "value", "args", "gives" } examples. Cover each kind of answer at least once.',
        ),
      );
      continue;
    }
    cases.forEach((example, index) => {
      const at = `${where}.cases[${index}]`;
      const args = helper.takes === undefined ? [] : validate(example.args ?? {}, helper.takes, 'args');
      const gives = validate(example.gives, helper.returns, 'gives');
      const value = helper.value === undefined || example.value === null || isGroupFor(helper, example.value) ? [] : validate(example.value, helper.value, 'value');
      const issues = [...value, ...args, ...gives];
      if (issues.length === 0) return;
      out.push(error('IR313', `A worked case of the helper "${name}" does not fit the helper's own shapes: ${issues.join('; ')}.`, at, 'Make the case match "value", "takes" and "returns", or correct those shapes.'));
    });
  }
  return out;
}
