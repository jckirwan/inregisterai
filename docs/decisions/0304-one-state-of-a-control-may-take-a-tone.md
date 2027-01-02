# 0304. One state of a control may take a tone

**Status:** Proposed, 2027-01-02
**Waits for:** the maintainer's yes.
**Box:** UI config and brand: base UI config. Components: atoms.

## Context

Libraries colour one state of a control on its own: a red button that stays red under a pointer, an unticked box filled red when
it is wrong, a chosen chip drawn outlined or pale, a chosen tab in a second colour. A brand setting or a use could say the tone at
rest, and not for the state.

## Decision

- `--button-tone-hover: tone` keeps a toned secondary, quiet or text button in its tone under a pointer and pressed, on the fill it
  has at rest. Nothing new is painted behind the words.
- `--tick-wrong-box-surface` fills a wrong box that is not ticked. Its edge stays the danger colour.
- A chip takes `chosenlook: outline`, with `chosentone`, or `chosenwash`, a step of the wash scale, whose words colour is held on it.
- A row takes `chosentone` with `look: tabs` too. The chosen tab then has no fill, so it stands where every tone is held.

Faded words while loading or disabled stay refused (0210).

## Options weighed

- A hover colour for each tone: sixteen more settings for one library's look.
- A pale fill of the tone under a pointer: a new pair the check would have to hold for every tone.
