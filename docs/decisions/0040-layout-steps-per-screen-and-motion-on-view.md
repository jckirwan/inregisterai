# 0040. Layout steps per screen, settings that fight, otherwise, and motion on view

**Status:** Accepted, 2026-12-13, with the merge of #136. Asked for in issues #127, #128 and #129. Changed by [0201](0201-motion-focus-timing-and-showing-parts.md).
**Box:** Components: atoms (row, columns, container, text, list), the page drawer; UI config and brand: base UI config (the frame, measure and stagger scales)

Extends [0024](0024-per-use-looks-are-named-steps.md). Nothing in it is replaced.

## Context

A real content-driven site was rebuilt from its rendered page under the pixel-perfect bar ([0019](0019-the-pixel-perfect-bar.md)), with one brand and steps only. These could not be drawn:

- A row with its items centred, or spread round them.
- Two columns in a proportion that sit side by side from 1024px. They always split at 768px, so they overflowed between the two.
- A page column 32px from the edge on phones and 48px on wide screens. A space step is one step at every screen size.
- A page column of the width the site measures. A container's widest is one of Tailwind's breakpoints, with no scale, so a measured width cannot be fitted.
- A one-line intro wider than 70 characters. Text is held to 70 characters with no step.
- A placeholder icon for an entry with no logo. `when` has no "otherwise".
- A run of words on one line with a separator between them and none after the last.
- Cards that rise into view one after another, on first paint or as they scroll into view.

The maintainer's principle for all of them: deterministic enough that drift cannot happen, and flexible at the configuration and atom level, so the right way is the easiest path. Every new look is a step or a fixed list, checked. Defaults draw today's look exactly. Two settings that would fight on one use are refused by the check. Motion honours reduced motion.

## Decision

- **A space setting may take a step per screen.** A card writes `"scale:space per screen"`. A page gives a step, or a step for the smallest screen then a step at each of Tailwind's screen sizes where it changes, the way columns are written: `"paddinginline": "5 lg:6"`. Every part is a step of the scale (IR105); a length in any part is a typed-in look (IR125). The brand stylesheet writes a class for each step at each screen size, but only for settings some card takes per screen. The first are the gap and padding of `columns` and the padding of `container`. Container sizes are left out for now: the step classes are written once, and a container query needs the container's name.
- **Three new scales.** `frame` (`narrow`, `regular`, `wide`, `wider`) is how wide a container or a set of columns grows, read from `--frame-*`. `measure` (`narrow`, `regular`, `wide`, `none`) is how long a line of text runs, read from `--measure-*`; `regular` is 70 characters, and is what text uses when no step is named. `stagger` (`short`, `regular`, `long`) is how long each item of a list waits after the one before it to arrive, read from `--stagger-*`. Their defaults are in `shared.css`, and a brand may set its own.
- **Row.** `spread` grows from `start | apart` to `start | center | end | apart | around | evenly`. A new `align` (`start | center | end | baseline | stretch`) says how the items line up across the row; left out, it follows `grow` as it does today. Both are fixed lists, like text `align` in 0024: behaviour, not looks.
- **Columns.** A new `split` names the screen size, one of Tailwind's breakpoints, from which two columns in a proportion sit side by side. Left out it is `md`, as today. A new `frame` caps the columns at a frame step, centred.
- **Container.** A new `frame` takes a frame step in place of `max` and `widen`.
- **Text.** A new `measure` takes a measure step.
- **An inline list, not a new block.** `list` takes `kind: inline` and a `separator` word. The items run on in one line that wraps, each still a list item, with the separator after every item but the last. The separator is drawn by CSS with empty alternative text, so a screen reader hears a list of so many items and not the separator. The block never moves or wraps its children ([0022](0022-blocks-and-frameworks-that-own-the-dom.md)).
- **`otherwise`.** A node with `when` may have `otherwise`, a list of nodes drawn in its place while the value is not truthy. It is walked by every rule, like a slot.
- **Motion on view, one after another.** A node with `enter` may say `enterOn: view`: it waits, unseen, until it first comes into view, then plays. `draw`, the default, is today's: it plays each time the node is drawn, which on a page's first paint is the first paint. A node with `each` and `enter` may say `stagger` with a step of the stagger scale: each item waits its place in the list times the step, counting no further than the eighth item. Nothing waits and nothing moves for a person who asked for less motion, on a page drawn on a server, or in print. The a11y gate proves it in a real browser.
- **Settings that fight are refused, as `together` rules.** These are written in the card's `together`, the one mechanism of [0039](0039-settings-that-go-together-and-a-button-size-of-words.md): on columns, `split` and `stick` need `proportions`, and `proportions` refuses `min` and `columns`; on container, `frame` refuses `max` and `widen: step`; on list, the word `separator` needs `kind: inline`; on row, `spread` refuses `grow` as `first`, `second`, `third` or `last`. To say these, `together` takes a word as a setting and a list of values. The check refuses a use that breaks one (IR136). On a node, `otherwise` needs `when`, `enterOn` needs `enter`, and `stagger` needs `each` and `enter`; no card declares a node's fields, so these rules are written once in the check, in the same shape as `together`, and raise the same code.

### What the check refuses

| Code | What it refuses |
|---|---|
| IR136 | The `together` rules above broken on one use (0039), and `otherwise` without `when`, `enterOn` without `enter`, `stagger` without `each` or `enter` |

Existing rules carry the rest. IR105 refuses a step per screen with a part that is not a step, and a stagger step the scale does not have. IR125 refuses a length in a step per screen. IR501 and IR510 hold the new scales in every brand.

## Options weighed

- **Settings per screen size** (`paddinginline-lg`). Rejected: five times the settings on every card, and nothing a Tailwind user would recognise.
- **An inline run as a new block.** Rejected: `list` already is the list, with its roles. One more `kind` is less to learn than one more block.
- **`unless` beside `when`** instead of `otherwise`. Rejected: two sibling nodes that must name the same value drift apart. One node with two branches cannot.
- **Fights written in the check, block by block.** Rejected: a customer's own block could not say its own. On the card, every block says them the same way, and the reference lists them.
- **`needs` and `fights` as two card fields of their own.** First built that way, beside `together` from 0039. Rejected: two mechanisms for one idea, and no `why` in the message. One field, one place to look.

## Consequences

- Every default draws what it drew before. Text keeps 70 characters (now the `regular` measure step), columns still split at `md`, and a row still lines up by its `grow`.
- The brand stylesheet grows by one class per step per screen size for each setting taken per screen, about two hundred short rules.
- Phones get the new scales as typed lists. A step per screen is a string, so a phone target that wants it must read it the way the web does.
- A design that needs a step per screen on another setting, or a container size, is a small card change and a gap logged against 0019.
