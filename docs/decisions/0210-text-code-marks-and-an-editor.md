# 0210. Text is cut and marked, code is coloured and compared, and formatted text is typed

**Status:** Proposed, 2027-01-01. Changes row 54 of [0165](0165-the-whole-list-of-behaviours.md), which left editing rich text out.
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms, behaviours and the behaviour registry, the block registry

## Context

A page could not balance or cut words except at their end, show a button only when words were cut, mark a word inside a paragraph, colour or compare code, or let a person write formatted text.

## Decision

- **Cutting and wrapping are settings.** `wrap` on text and heading, `cut` (end, start or middle) with `truncate` on text. A heading is never cut short: it says where a page is, so all of it can be read. Cut words stay whole for a screen reader.
- **A part unfolds by a behaviour.** `unfold-cut` on a button unfolds a clamped text or a stack folded at `foldheight`, and draws the button only while something is cut. Without the behaviour a folded stack scrolls, and takes focus when it holds nothing to focus, so nothing is out of reach.
- **Marks are parts of rich text**: code, key, mark (with a wash), underline, strike and tone. Struck words need `strucklabel` (IR330), since a line through words is not read out. Rich text also draws quotations, code, rules and tables.
- **Highlight finds.** With `find` or `terms` it draws a whole text and marks what it finds, so the marks wrap with the sentence.
- **Code sample** colours by a closed list of languages, with brand settings held to the text floor. It numbers lines, marks them, and shows added and removed lines with a sign, never by colour alone. With `was` it compares two texts, as the helper `text-changes` does.
- **A heading may be pressed.** `pressable` puts a button inside the heading, and `cover` stretches it over its card. Like the ranked disclosure (0186), the heading keeps that one control.
- **One new atom, `rich-text-editor`**, because no atom can hold a selection in formatted words. Its value is the structured value rich text draws, never markup. Pasted and dropped content is read as plain text. Its editing code is loaded only where an editor is drawn. Its buttons are a composition: the behaviour `format-text` on buttons, in a toolbar. Tab leaves the box.
- **Words filled with a gradient** (`gradient`) take the brand's `--words-fill`, each of its colours held to 4.5 to 1.

## Weighed

- **A ready editing library.** It would bring its own document model and looks. The value here is small and already defined.
- **The browser's own formatting commands.** They write markup and looks the value does not hold.
- **Faded words for a pending row.** Faded words can fall under the contrast floor. The muted tone is the way.

## Consequences

- The editor is built for the web. Its pictures and tables are kept and shown, and are not edited.
- Code colouring is a small reader, not a parser. A part it does not know stays plain.
