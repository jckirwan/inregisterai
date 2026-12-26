# 0127. Scale steps, APIs and maps register through the door

**Status:** Accepted, 2026-12-26. Built, in issue [#383](https://github.com/jckirwan/inregisterai/issues/383).
**Box:** UI config and brand: the UI config registry. State: API.

Adds to [0005](0005-one-door-guarded-by-the-check.md), [0024](0024-per-use-looks-are-named-steps.md) and [0035](0035-calls-to-other-apis-headers-from-the-site-and-registered-maps.md).

## Context

Each registry has an arrow into the state registry, and there is one door. A new brand could already register through it. Scale steps, APIs and maps could not: they were added only by editing files.

## Decision

1. **A change may carry `scales`, `apis` and `maps`.** Each is checked as the files are. Any writer may send them, as with a new brand. The sign-in adapter an API may name still needs the maintainer.
2. **Steps go on scales that are there.** The door takes `steps`, `after` and `before`. It does not take a new scale, or change what a scale reads or draws.
3. **The door adds the floors a new step needs.** Where a scale asks for a floor on each step, the door writes it with the step, from the scale's own rule. A writer cannot choose a weaker one, and every brand must meet it.
4. **The door cannot take a step or a brand out.** So a scale holds at most 64 steps.
5. **An API or a map is removed with `null`**, and one that a call or a page still uses stays.
6. **The live definition carries every API**, not only those a session needs, so a site sees a new one.

## Consequences

- A site's typed client and its gateway code are generated. A new API or call reaches the live definition at once, and reaches that code when the site is built again.
- The registry's own gateway clears a stored token when an API or call that uses it changes ([0060](0060-the-signed-in-visitor-and-the-gateway.md)). Set it again.
- Any writer may point an API at a setting, so a setting is an API's address only when an owner set it as one ([0058](0058-a-project-has-owners-who-sign-in.md)). The registry's gateway clears any other value, and the owner sets it again.
