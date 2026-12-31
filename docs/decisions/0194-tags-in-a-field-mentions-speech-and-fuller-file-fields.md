# 0194. Tags inside a field, mentions, speech and fuller file fields

**Status:** Proposed, 2027-01-01. Changes rows 51 and 52 of [0165](0165-the-whole-list-of-behaviours.md) and widens [0171](0171-a-field-may-shape-what-is-typed.md)
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms (`text-field`, `text-area`, `file-field`, `file-preview`) and the behaviour registry.

## Context

A rebuild of other kits' components could not be made from config: tags inside a field's edge, names offered at the caret, speech as words, a mask held to some letters or put back when unfinished, and a file field drawn as a box or a large area.

## Decision

1. `text-field` takes `wraps`, so what stands at its start shares lines with the typing.
2. `tag-entry` takes `split`, `leaving` and `closed`, moves among entries by the arrows, and gives each entry a key so a list can keep repeats.
3. A mask takes `maskletters`. `restore` puts an unfinished value back as the person leaves, and only with words that are read out, so nothing changes unheard. A grouped number takes `decimals`, and `step` with `min` and `max` as a spin button.
4. Two behaviours: `mentions` and `dictate`. A field with mentions stays plain text. `text-area` underlines signed words in a copy laid over it. An editable field of rich marked runs is not built: the plain field keeps the caret, paste, undo and screen readers as the browser does them.
5. `file-field` is drawn as `plain`, `box` or `area` too, and takes `icontone`. The real control covers each, so a press and the keys are the browser's own.
6. `drop-files` says whether what is carried fits, and may take dropped or pasted words. `list-files` gives each file's size.

## Consequences

Speech recognition is the browser's own. Some browsers send the sound to their maker, and some have none, where the button is not shown. A card should say so where that matters.

## Turned down

An editor for tokens among typed words. It is a large new atom for one look.
