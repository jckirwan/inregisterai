# 0055. A composition gives a look to its slot content through looks on atoms

**Status:** Proposed, 2026-12-14. The maintainer chose this answer (option 1) in discussion, and accepts the record by merging it. Builds on [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md), and keeps [0009](0009-blocks-hold-no-words.md), [0016](0016-html-first-and-agnostic.md) and [0024](0024-per-use-looks-are-named-steps.md)
**Box:** Components: atoms, the block registry, behaviours and the behaviour registry

## Context

[0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) turns every coded block above an atom into a composition of atoms and behaviours. The structure group (alert, breadcrumb, navbar and sidebar) was tried first and kept coded, for one main reason and several smaller ones.

The main one: **a composition has no element of its own**, and an `outlet` only places what the page gave it. The coded blocks give a look to the blocks a page puts in their slots: the navbar draws its links as quiet pills, and as full rows when folded; the breadcrumb draws a muted trail with a symbol between the links; the sidebar draws group headings small and its links as rows; the alert draws its body in the muted colour. A composition had no way to say any of that.

The smaller ones:

- `fold-when-narrow` folds by the screen's width, in script. The navbar folds by its own width, in CSS, so it is folded on a page a server drew before any script runs.
- `link` and `mark-current` both set `aria-current`, and nothing could say "the last one is current".
- The alert says its words aloud, and they include its body, which is slot content a composition cannot read.
- Nothing put a tone on a symbol or an edge, or named a box by its headline.
- A slot left empty could not be left out, so it still took room.
- The React scenario and the accessibility gate's tap check drew `ir-navbar` and `ir-breadcrumb` as elements.

## Decision

### Looks on atoms reach the content in them

- An atom that holds other blocks may take a **`look`** setting: a name from a closed list on its card. The look applies to whatever is placed in the atom, including what an `outlet` places there. This is how a composition gives a look to its slot content.
- Every value a look uses is a brand setting, as for any atom ([0024](0024-per-use-looks-are-named-steps.md)). A look is never a typed value, and never a list of classes a page writes.
- **The list is closed.** Each look is written once, in the atom's code, and named on its card with what it does. A new look is a change to the atom, made in the open like any other. The first ones:

| Atom | Look | What it does to what is placed in it |
|---|---|---|
| `region` | `bar` | Links are quiet pills in one line, the page being shown marked by a bar under it. When the bar is narrower than the `2xl` container size, the links are full rows and the page being shown is marked down its start edge. A `divider` among them splits them into groups |
| `list` | `trail` | The items run on in one line, small and muted, the page being shown darker, with the brand's `next` symbol between two items. A screen reader does not say the symbol |
| `stack` | `quiet` | Words are in the muted colour, at normal line height |
| `row` | `brand` | Words are in the heading face, semibold, and a link is not underlined |
| `list` | `pages` | Square ghost links in one line that wraps, the page being shown with an edge in the text colour and semibold. A first link whose words are not a number gets the brand's `back` symbol before them, a last one the `next` symbol after them, hidden from a screen reader. So pagination types no icon name |
| `row` | `segments` | Radios as joined segments in one line as wide as what it holds, the picked one with a thick inside edge and heavier words. Anything else placed in it is not shown, and the row's own layout settings do nothing |
| `row` | `tabs`, `pills` | The buttons placed in it are the quiet tabs of a set of tabs, the chosen one darker and semibold; `tabs` sits them on a rule with a bar under the chosen one, `pills` fills the chosen one. With these, `overflow`, `numbers`, `tabpadding`, `numbergap` and `numbertone` shape the row ([0057](0057-keyed-outlets-one-owner-for-a-choice-and-grouped-sidebars.md)) |
| `stack` | `options` | A list of choices that opens over the page: the overlay's edge and surface, scrolling when long, each shown option a full-width row, filled when hovered or when it is the active choice |

- A look styles the elements the blocks placed in it already draw. It never moves, wraps or makes a block, so a framework that owns those blocks keeps them.

### One owner per ARIA attribute

- An ARIA attribute on one control has one owner, as 0053 already says for two behaviours. When a behaviour keeps an attribute true on an atom's control, **the atom yields it**.
- `link` marks itself `aria-current="page"` when it points at the page being shown. When `mark-current` works over the link, it tells the link so, and the link stops setting `aria-current`. The behaviour alone sets it.
- `mark-current` takes `last`: the last item is the current one, as in a breadcrumb trail. It takes `current` or `last`, never both, and the check refuses a use with neither or both (IR171).

### A step for every control inside

- `list` and `row` take `tap`, and `row` takes `density`: a step for every control placed in them, as a coded block's own `tap` and `density` were. So a composition passes its `tap` on to the atom that holds the page's controls. A setting bound to one the page may leave out is not known to be given, so IR136 leaves that use to the composition's own card, which holds the same rule.

### A group of radios

- A behaviour, `pick-one`, makes an atom a named `radiogroup`, named by `label` or `labelledby`. It draws nothing and takes no key: the radios keep their real inputs, so the browser keeps one picked and the arrow keys move between them.

### Folding by the width around it

- `fold-when-narrow` takes `within`: `screen` (the default, as today) or `container`. With `container`, it folds by the width of the nearest size container around the atom, under the `below` step of the container sizes (`sm` to `2xl`).
- With `container`, the fold is drawn by CSS from marks the behaviour writes. A page a server drew is folded before any script runs, and a phone shows the menu button, not the links. The behaviour still owns `aria-expanded`, `aria-controls`, the press and Escape.
- It does not raise `fold` with `container`, because script does not watch the width. The check refuses a `container` fold with no size container around it in the same composition (IR172).

### Words said aloud from a part

- `announce` takes `says`: a handle. It says the words of that part, a moment after it arrives and again whenever they change. So an alert says its tone word, headline and body without joining words in a formula, and the words stay the page's own.
- `announce` takes `text` or `says`, never both, and the check refuses a use with neither or both (IR170).

### Tones

- `icon` takes `tone` (`info`, `success`, `warning`, `danger`). With a tone and no name, it draws the product's symbol for that tone, in the tone's colour. The symbols are named in the atom, as the alert named them, and drawn from the brand's set. Its `name` is no longer required, and the check refuses an icon with neither a name nor a tone (IR173).
- `card` takes `tone`, the same four: a wider edge down its start side in the tone's colour. It takes `labelledby`, a handle: the card is a named group, named by that part, such as an alert's headline. A card already takes `label`, its own words, for the popover's panel; a group has one name, so the card takes one or the other, never both.
- A helper, `or`, gives a value or another when the value is left out, so a composition can say "info unless the page says otherwise" without a formula.

### Rows that hold a group

- `row` takes `fit`: the row is as wide as what it holds and does not grow or measure its own width, for a group inside a bar such as the navbar's brand or its actions.
- `row` takes `narrow: keep`: the row never wraps, for a symbol beside words, such as the alert's icon and message.

### Empty slots

- `@slots.<name>` is true when the use gave something to the composition's slot of that name. With `when`, a box around an outlet is left out when its slot is empty, so it takes no room.

### Frameworks

- A composition is not an element. React, Vue and plain HTML draw it through a page: `ir-page`, `renderPage` or `drawPage`, as they draw any page. Making each composition its own custom element would need a second way to fill slots from the DOM, and two ways to draw one thing.
- The React scenario's breadcrumb check becomes a check of `list` with the `trail` look, whose items React owns. The composed breadcrumb is proved in the `ir-page` scenario. The accessibility gate checks the navbar's menu button on a drawn page, not a hand-written element.

### A field with a list of choices (the combobox, #174)

The combobox was the last overlay block still coded. It is a composition now: a `text-field`, a `stack` with the `options` look, and an `announce`. These are the choices made to get there, each the simplest that keeps 0053.

- **Three behaviours, one owner for each attribute.**
  - `live-value`, on the field: raises `value` with the words in the field each time they change, so the composition holds them as `@local.typed`. When the page's `value` changes, the new words go in the field once; a value that did not change never overwrites typing.
  - `filter`, on the list: shows only the choices whose words contain what was typed, whatever the letter case, and raises `filtered` with how many are shown. It alone owns `hidden` on each choice.
  - `active-descendant`, on the list: the combobox pattern with a list popup. Focus stays in the field. It alone owns `role`, `aria-autocomplete`, `aria-controls`, `aria-expanded` and `aria-activedescendant` on the field's input, `role` and `hidden` on the list, and `role`, `id` and `aria-selected` on each choice. It raises `open`; the composition holds `open`. The list is shown only while open and some choice fits, so its `open` read is `open` unless the count is 0.
- **A behaviour reaches another atom's control by its card.** `active-descendant` sits on the list but writes to the field's input. Its context gains `controlOf(element)`: the control that atom's card names. So a behaviour never guesses a tag (0053, answer 2).
- **The option draws itself when told.** `option` drew nothing; a select reads it. A behaviour that lists it as a row says so with marks: `data-ir-listed-by` (the behaviour owns `hidden`, so the option yields it, as `link` yields `aria-current`), `data-ir-typed` (the option draws those words heavier, its words to a screen reader unchanged) and `data-ir-chosen` (the brand's tick after its words, hidden from a screen reader). Not chosen: the behaviour drawing the heavier words (a behaviour never makes an element), and the browser's custom highlights (they cannot make words heavier).
- **A look for the rows.** `stack` look `options`: the overlay's edge, surface and motion, scrolling past `--list-height-max`, and each shown option a full-width row, filled when hovered or active. Every value is a brand setting.
- **Field settings.** `text-field` takes `required`, and `expands`: the brand's down symbol at the end of the input, in the same grid cell, hidden from a screen reader, with room so words never run under it. `anchor-position` takes `samewidth`, so the list is as wide as the field.
- **The count is said aloud.** An `announce` says the count while the list is asked open: the number and one of two words, `result` or `results`, chosen with `match` and joined with `join`. They are new required words on the combobox, because a screen reader needs them (0053: behaviours that speak need word slots). No codemod adds them: the check names each use that lacks them (IR203), and a codemod cannot write words in every language. The coded combobox said no count.
- **The event reaches the page by bubbling.** The field's own `change` carries the words, as the coded block's did, and IR155 counts it.
- Public name, settings, slot and event are kept, so the one use in the sample changes only by its two new words.

### What stays coded, and why

- A composed block replaces the coded one only when it passes every check the coded one passes (0053). Each block that cannot yet is kept coded, with the reason in the pull request that tried it.
- No block uses `passes` now. IR142 refuses a card that still writes it, as [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) planned.

## Consequences

- Alert, breadcrumb and navbar can be compositions with their public names, settings, words, slots and events kept, so pages and the InRegisterAi site do not change.
- The looks that lived in three coded blocks now live in four atoms, each written once and tested once.
- A server-drawn navbar is folded on a phone before script, as the coded one was.
- The sidebar needs more than looks: it groups the headings and links a page gives it in one flat slot into lists named by their headings, and it starts folded by the screen and then follows the person. Both need structure a slot does not give, so it stays coded until a record answers them.
- The combobox has no code of its own. Its keys and ARIA live in `active-descendant`, its narrowing in `filter`, its typed words in `live-value`, and its rows in the `options` look and the `option` atom.
- Rules: IR170 (`announce` with neither or both of `text` and `says`), IR171 (`mark-current` with neither or both of `current` and `last`), IR172 (a `container` fold with no size container around it), IR173 (an `icon` with neither a `name` nor a `tone`).
