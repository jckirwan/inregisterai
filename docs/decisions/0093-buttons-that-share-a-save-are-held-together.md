# 0093. Buttons that share a save are held together, steps after a failed action do not run, and the control shows the data again

**Status:** Accepted, 2026-12-23, with the merge of #372. Adds to [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) and corrects a consequence of [0083](0083-marks-in-a-long-list.md)
**Box:** State: UI only, API. Components: behaviours and the behaviour registry

## Context

Three gaps in what happens when an action ends (#370).

- A list of hundreds of rows has a star and a pass on each row. They run two actions on the same record. A button holds itself while its press saves (0083), but the other one could still be pressed.
- The format says the steps after an action do not run if it fails. The page did run them. The contract layer never throws: it answers with what the action came to, and the page took any answer as success. So "save, then close" closed after a save that failed.
- A toggle button, a switch and a checkbox turn over at the press, and a select, a slider and a radio show the new choice. When the save failed, the page's data had not changed, so nothing turned them back: the star stayed pressed, and a screen reader said so.

## Decision

- **A behaviour, `hold-together`, on the `row` or `stack` round the buttons.** While the press of one button inside is saving, every other button and toggle button inside is held the way 0083 holds the pressed one: presses are ignored, focus stays, and after the brand's wait it says `aria-busy` and `aria-disabled`. No reason is shown and nothing moves. The spinner stays on the button that was pressed.
- **Where it is placed says what is held.** Each drawn row is its own group. There is no key to write, so there is no wrong key.
- **It works at any depth of composition,** since the run already comes back to the pressed button (0083). A button drawn while the save is out is held too.
- **It always lets go:** when the run ends, whatever it came to, and when the row or the page goes.
- **It touches neither state nor the page walk.** The pressed button says that it waits, and the behaviour holds the rest of its group. In a list of 300 rows a press reads no other row and redraws no other block. A test counts both.
- **The check holds its use (IR158).** It refuses the behaviour round fewer than two buttons, round a list whose items have buttons of their own (one press would hold every row), and round a control that saves and cannot be held, such as a checkbox. It looks inside the compositions placed there too.
- **The steps after an action run only when it ended as `done`.** Failed, not filled in, too slow to get ready, replaced, withdrawn and not known all stop the list. What ran before is not undone.
- **One place decides, for every framework.** The rule is in the page drawer, which `ir-page` and `drawPage` share. A React site hands back what `layer.run` answers. A host with no contract layer hands back a promise: if it ends it worked, and if it throws it failed.
- **A raise still does not hold up the steps after it** (0083). The page that hears it may tie it to nothing. A close that depends on a save is written after the action, in the same list.
- **A control whose save did not work shows the page's data again.** This holds for `toggle-button`, `switch`, `checkbox`, `select`, `slider` and `radio`, tied straight to the action or through any depth of compositions. If the data changed meanwhile, the data wins. Bound to nothing, the control goes back to the last state that worked. "Worked" is the same rule as for steps, and every action the press started must have worked.
- **A group of which one is pressed goes back as a whole.** With `press-one`, a press unpresses another button. When the save did not work, tied to the button's own change or to the group's `choose`, every button of the group shows the data again.
- **A set of radios goes back as a whole.** Choosing one lets go of another, so every radio with that name, in the same form, shows the data again.
- **A list drawn from parts does the same.** `pick-option` remembers a pick until the page gives a new value, so when the save did not work it shows the page's value again, and the button its words.
- **What is not a save is left alone:** a press with no action behind it, and a control bound straight to a local value, which its composition owns. A text field always keeps what was typed.
- **The newest press decides.** A switch is not held while it saves, so an older press that fails does not undo a newer one.
- **The drawer does it, once for all of them.** It knows what the data says of each control it drew, and sets that one control again before the hold ends. The page is not walked, focus stays, and `aria-pressed` or the real tick is right again.

## What was turned down

- **An optimistic value in the contract layer, undone on failure.** The layer has none. It would be a second copy of an answer in state, which 0088 keeps in one place.
- **A status to bind to, such as `status.<action>.<row>`.** It needs a key for each row, a new thing to read, and a new setting on each button that holds without a reason, since `disabled` must show one. That is three ideas, and a tool can leave out or mistype any of them. Each change would also walk the whole page twice for every press.
- **A step that runs when an action ends.** A definition would set a value before and clear it after. If a tool leaves out the clearing step, a row is stuck, and the check cannot tell every case.
- **A setting on `row` and `stack`.** It would be one more setting on each layout atom, for something that draws nothing. That is what a behaviour is for (0053).
- **Holding every button of a composition by itself.** Two buttons in one composition often have nothing to do with each other.

## Consequences

- **An existing site changes.** A list such as `["team.save", { "close": "edit" }]` no longer closes the window after a save that failed. A site that relied on the old way puts those steps before the action.
- A React site whose own function wraps `layer.run` and returns nothing keeps the old way until it returns the answer.
- The check cannot know that two actions change the same record, so it does not ask for `hold-together` where it is missing.
- Buttons in two cells of a table row have no atom round them both. They go in one cell.
- A part of the page cannot read that an action is running. If a real page needs that, it is a new record.
- The actions an action names under `runs` are not steps. Each still tells its own outcome, and no button waits for them.
- A value a composition keeps in its own local values is its own to put back, as before.
- With no contract layer, a promise from `onAction` that throws is no longer an unhandled error in the console for a switch, a checkbox or a field, as it already was not for a button. The host says its own failures.
