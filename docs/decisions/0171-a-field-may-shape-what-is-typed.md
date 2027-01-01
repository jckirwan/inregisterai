# 0171. A field may shape what is typed, and sends the plain value

**Status:** Proposed, 2026-12-31. Replaces rows 51 and 52 of [0165](0165-the-whole-list-of-behaviours.md). Changed in part by [0193](0193-text-areas-codes-and-helpers-in-fields.md) and by [0194](0194-tags-in-a-field-mentions-speech-and-fuller-file-fields.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms (`text-field`)

## Context

0165 left out marks put in while a person types (row 52), because they move the caret and break paste, and tidying an amount (row 51), because a field sends what was typed. A rebuild of other kits' components could not make a phone, code or money field without site code.

## Decision

Both rows were right about a badly made mask. They are built with those faults answered.

- `text-field` takes `mask`, a declared pattern: `#` a digit, `A` a letter, `*` either, anything else a mark the field puts in. It takes `format: thousands`, a named format that groups a number as the page's language does. Neither is code.
- The caret stays beside what it was beside. A mark is put in only once something follows it, and Backspace at a mark takes the character before it. A paste is read by the same rules, so marks in it are passed over. Nothing is shaped while an input method is composing.
- The value is the plain one, with no marks: in `change`, in `value`, to `live-value`, and in a form's data. So nothing changes behind the person's back: what is sent is what they typed.
- An unfinished mask is refused with the field's `invalid` words, so `mask` needs them.
- A mask holds no words (IR230). The shape is said in a label, a hint or a placeholder.
- `mask` and `format` refuse the settings that count or change the shown words (`minlength`, `maxlength`, `digits`, `boxes`, `suggestions`) and the kinds `email`, `url` and `password`.

## Still refused

- A field that changes what was typed into something else, such as rounding or capital letters.
- A mask or a format written as code.
- Shaping on `number-field`: the browser's number input takes no marks. Use a `text-field` with `format: thousands`.
