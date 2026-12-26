# 0092. The check follows a visitor's value, and the page goes by the mark

**Status:** Accepted, 2026-12-23, with the merge of #371. Adds to [0060](0060-the-signed-in-visitor-and-the-gateway.md), [0073](0073-a-slice-may-keep-chosen-fields-in-the-pages-address.md) and [0075](0075-a-sign-in-that-cannot-tell-says-so.md)
**Box:** State: API, UI only, the state registry (its door)

## Context

0060 empties what is marked `visitor` when the visitor leaves. Nothing made a definition mark the right things. A slice filled from a visitor's answer and left unmarked stayed after sign-out, and a kept one opened for the next person.

The page tried to work this out for itself, by following copies from one slice to another. Each fix left another route: a value in kept storage, an argument a page or a composition hands on, a site's own component asking with it. A browser sees values arrive, not where they came from. The definition says where they can go, and the check already follows it for addresses (IR661).

## Decision

- **A slice that can be given a visitor's value says `"visitor": true`, or the change is refused** (IR670). The check follows the value through `sets` and `runs`, event args on pages and compositions, local values, raises, and the answer of a call asked with a visitor's value, whether in `args`, in a page's `input` or in the named fields sent from the page. The fix it gives is the line to add.
- **The page goes by the mark and nothing else.** An answer is a visitor's when its call is theirs, or its input reads a marked slice. No copies are followed in the browser.
- **When a visitor leaves or changes, the cache forgets every answer of a visitor's call, and every answer asked with any input, whoever asked.** No caller says which answers are theirs, so none can forget to. A public call asked with no input answers everyone alike and stays. One someone still listens to is asked again once the state has settled. A page's public rows stay on screen meanwhile.

- **A marked slice never stands in the address, and every field of it, listed or not, is theirs.** A list of the visitor's own, searched and paged by its API, is two slices: page, size and order, which are pressed, in an unmarked slice with an address; what is typed, in a marked one. IR666 asks for the address only for what is unmarked. `past` carries a number from their answer, so such a list answers it with page 1. The check's refusals say this.
- **A private value may reach only a marked slice, whatever the slice is used for** (IR670). Private is what a visitor's call answers, what a marked slice holds, and what a person types on a page that needs a signed-in visitor. Sign-out empties marked slices only, so a slice that is merely shown would keep it too. Words typed into a slice that a visitor's own call is asked with are theirs on any page. A press or a pick is not typing: a switch, a tick box, a radio, a slider, a colour and a list of choices set nothing private by themselves.
- **A marked slice named inside a kept or shared, unmarked one is refused** (IR670), since such a slice is written and sent whole. The keeper also leaves the marked one out of what it writes, sends and reads back, so it holds for a definition nobody checked.
- **A mark needs a visitor's session** (IR671). With none, no one signs out and nothing is cleared.
- **A page drawn from state, with no layer, goes by the same count.** The visitor's slice carries how many have left, and `drawPage` starts again when it moves, so a host cannot forget to.
- **A host that loads its own data says when it asked.** It passes the state from then, `loaded(data, status, state)`, and an answer asked before a visitor left is dropped. A bare `loaded(data)` is the one exception: on a handle already drawn again for the next person, it cannot be told apart from theirs.
- **A switch or a pick is not held by the rule on typed words.** One that says something private belongs in a marked slice.
- **The check does a bounded amount of work** (IR672). A composition drawn twice with the same marks is followed once. A change with more to follow than that is refused, never passed unread.
- **The rule on links reads the words typed in the bind.** A query start that comes from content, a slice or a setting is not seen, so type the path and its `?` or `#` in the bind that joins the value, and keep secrets and private words out of it.
- **A composition's event carries what its raise hands over.** A name the composition raises is heard from that raise only, never also from a block inside that names an event the same, so the check follows nothing else. A name it lists and never raises is the block's own event, passed on as before.

## Where a slice's value goes, and what holds it

| Place | What holds it |
|---|---|
| Drawn on the page | `ir-page` and `drawPage` start the page again when a visitor leaves, with its typed words, local values and open overlays. A marked slice is emptied first |
| A drawing that was replaced | Its handle keeps no state, data or content. It moves only to a drawing of the same page made under the same count of departures, and otherwise does nothing. A state from before a visitor left is ignored |
| Kept in the browser | A marked slice is taken out at sign-out, and read back only for the visitor it was kept for (0075). An unmarked one can hold nothing private (IR670). A marked one inside another is left out of it |
| Shared between tabs | Sent with whose it is, and ignored by a tab with anyone else. The rest as above |
| Sent with a call or an action | A visitor's call is made only while they are signed in. A marked slice is empty after sign-out. An action begun for one visitor is dropped for the next |
| In the address | A marked slice has none (IR661). No private value reaches an unmarked field by any route the check can follow (IR661). What was pressed stays after sign-out, in the address and in history |
| In the query cache | Every answer of a visitor's call, and every answer asked with any input, is forgotten. An entry the cache let go holds no answer, whoever still has its handle |
| Kept aside for the same visitor | Typed words, when a session runs out: in memory, for the same visitor only, for 15 minutes (0075) |
| Answers carried into the next drawing | Each goes with whose it was, and is dropped once they have left |
| Answers still on their way to whoever asked | A page load begun for one visitor is not given once they have left |
| Stored before the slice was marked | A marked slice found inside what was kept for the slice around it is not read back |
| HTML a server drew | **Not held.** A site's server that draws a visitor's data into a page sends it as private and not to be stored. The browser shows it until the page's script has asked who is signed in |
| A site's own code, and the browser's own memory of forms | **Not held** |

## Consequences

- A definition that passed before may now be refused. It was keeping a visitor's value past their sign-out.
- After sign-out the address may still hold the page number and the order the last person pressed. They say nothing about anyone.
- On a page that needs a signed-in visitor, anything typed goes to a marked slice, a search of public things included. So its words are not in the address, and a link to such a search opens without them.
- The trace errs towards refusing: a control that shows any of a visitor's data makes what it says theirs.
- A public question with an input is asked again after a sign-out. That is one call for each one on screen.
- **Not held: a site's own code that copies a value out by hand.** A component or an owner's code that reads a marked slice or a visitor's answer and writes it elsewhere, into its own storage, a module variable or an unmarked slice, is outside the definition, and the check cannot read it. Nor is a question such code still holds with the old value and asks again.
