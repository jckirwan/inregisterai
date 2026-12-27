# 0141. Four rules that grew while gaps were closed

**Status:** Accepted, 2026-12-27, with the merge of the pull request for #398 and #399. Built. Replaces one line each of [0067](0067-formatters-by-name-in-the-content-layer.md), [0126](0126-nothing-is-sent-that-fails-the-check.md), [0128](0128-an-atoms-code-is-read-and-only-atoms-are-coded.md) and [0130](0130-a-brand-may-have-a-dark-and-a-more-contrast-side.md)
**Box:** Components: atoms. State: API and the one door. UI config and brand: conditions. Content, language and region: formatters

## Context

Closing the gaps of #398 and #399 changed what four accepted records say. Each change is small. None had a record of its own, so they are here in one place.

## Decision

1. **An atom's code is read with the files beside it.** [0128](0128-an-atoms-code-is-read-and-only-atoms-are-coded.md) said the check reads one file and does not follow what it imports. It now also reads the files an atom imports from its own card's folder. It leaves out a file that is another card's code, since that card is checked by itself. It sees a class imported under another name, one taken from `customElements.get`, and an element made with `new`. An atom built on another atom's class is refused (IR722), as one that makes another atom is (IR721).
2. **A canned answer is held to its call.** [0126](0126-nothing-is-sent-that-fails-the-check.md) left the answers in `contract/mock/` out of the check. An answer that is not of the shape its call `returns`, or is for no call, is now refused (IR686). The door takes a canned answer, and taking a call out takes its answer out.
3. **"No pair lower" is about the pairs the floors name.** [0130](0130-a-brand-may-have-a-dark-and-a-more-contrast-side.md) says a more contrast side makes no pair it touches lower than before (IR545). That covers two brand settings that a floor names together. It leaves out the row tints the product mixes from a brand's colours: a stronger danger red makes a danger row a little darker, so black words on it lose a little. The tints are still held to the raised floors.
4. **Two more ways to write a value.** [0067](0067-formatters-by-name-in-the-content-layer.md) left units for later. The `unit` kind writes a measure such as kilometres, in the way of the language, and never changes one unit to another. `month` is a date formatter that writes a month and a year.

## Consequences

- A site's atom that hid what it makes in a helper file, or is built on a product atom, is refused after an upgrade. The check names the file.
- A definition whose canned answers have drifted is refused until they are put right.
- The check still reads code with patterns. It does not see every way to hide an element, and [0137](0137-a-sites-atom-and-also-makes.md) asks about one that is left.
- A site that wants another unit than the one its data has works it out with a helper or in its backend.
