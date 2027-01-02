# 0287. A rating may go back to none

**Status:** Proposed, 2027-01-02. Built in the `radio` atom and the `noted-stars` recipe
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms
- Keeps: [0017](0017-accessibility-proved-by-tests.md), and the radio group pattern for every set that is not a rating

## Context

A rating is a set of radios with `markicon` and `upto`: one group, one Tab stop, each star with its own words. Rebuilt pages did not use it, since a star once chosen could not be taken back. In a set of radios the browser only moves a choice. It never lets one go.

## Decision

- **`radio` takes `clears`, only with `upto`.** A press or Space on the chosen star lets it go, and `change` says an empty value. The arrows choose as they move and let nothing go.
- **Only a rating has it.** No stars is a value of a rating. In any other set of radios, such as the alignment of a text in a toolbar, the pattern has no way to let a choice go, and a person who hears "radio button" does not look for one. Those stay toggle buttons, as in `toggle-group`, which say they are pressed and can be let go.
- **Refused with `required`**, since a rating that must be given cannot be taken back.
- **`emptytone` colours the empty star**, a step of the tone scale, as `tone` does the filled one. Filled or empty is still told by shape.

## Consequences

- It is off unless asked. A radio with no `clears` does as the browser does.
- A page that stores the value must take an empty one.
