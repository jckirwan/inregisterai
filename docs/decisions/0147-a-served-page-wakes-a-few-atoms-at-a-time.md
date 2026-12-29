# 0147. A page a server drew wakes a few atoms at a time, and its HTML says what each control holds

**Status:** Accepted, 2026-12-29, #421, #422, #434, #441. Adds to [0121](0121-a-long-page-is-drawn-in-steps.md) and [0144](0144-a-drawn-page-is-ready-before-the-code.md).
**Box:** Components: the page registry (the page drawer, and a page drawn on a server)

## Context

A page drawn on a server is in front of the reader before the code comes. When the code came, every atom on the page woke in one turn. On a slow phone that one turn held the page for about 170 ms, and a press in that time waited.

The server's HTML also said nothing of what a control held. A switch that was on, a slider's value and a chosen date were all drawn as empty until the page woke, and then they moved.

## Decision

- **The page is still drawn whole, in one turn (0121 stands).** What is spread out is the waking of the atoms the server already drew.
- **Atoms wake a few at a time, those nearest the top of the page first.** Each turn is kept short, and the browser may paint and take a press between turns. The page is then drawn over its atoms in one turn, as before.
- **`drawPage` does the same when given `inSteps` (#441).** Its handle works from the start, and what it is told while the atoms wake is what the page is drawn with. Without `inSteps` it still draws at once, as 0121 says.
- **Three kinds of atom are not woken early.** A field wakes in the turn that keeps what was typed. A window opened early is handed over in that turn too, as 0144 says. An atom that raises an event waits for the page, since nothing hears it before then. A button and a link may wake early: an early press is remembered, and the browser follows a link by itself.
- **`data-ir-drawing` stays on a served page until its atoms are awake.** A site that waits for a page waits for the mark to go, and no longer for the end of the turn.
- **The server's HTML says what each control holds:** on or off, the choice, the value. The page looks the same before and after it wakes.
- **A secret is in no part of that HTML.** A field is secret when its kind is a password or it is hidden, or when its `autocomplete` names a password, a one-time code or a card. Its value is taken out of the control and out of the atom that drew it, whatever the value is.
- **As it wakes, a page keeps only what the reader changed.** Every other value is what the page knows by then.
- **Nothing in a server's HTML waits to come into view.** No server knows the view, and an item left waiting would never be shown. Once the page wakes, the browser says which of these items are out of view, and only those wait, unseen, until they come into view.

## Options weighed

- **Wake everything in one turn.** Simple, and too long a turn for a slow phone.
- **Wake an atom only when it comes into view.** A reader who jumps down a long page with the keyboard would land on atoms that are not awake.
- **Leave control state to the browser.** Every control with a value moves as the page wakes, which a reader sees.

## Consequences

- A site that read a served page at the end of the turn it gave the page its `contract` must wait for `data-ir-drawing` to go.
- A field that is secret only by its name is not known to be one. A site gives such a field a kind or an `autocomplete` that says so.
- `data`, `content` and `state` reach the browser as they are given. A secret is not put in them.
- `bun run wake-cost` holds the longest turn and the blocking time to a budget, so the cost cannot come back unseen.
