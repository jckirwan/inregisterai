# 0077. Rich text, lists and table heads can match running text

**Status:** Accepted, 2026-12-23, with the merge of #363. Issue #352. Adds to [0048](0048-where-a-link-opens-quiet-edges-short-text-buttons-and-pictures-from-answers.md) (where a link opens) and [0044](0044-named-shapes-fixed-by-the-product.md) (named shapes). Keeps [0068](0068-no-atom-draws-a-control-it-does-not-keep.md) (links are rich text's one exception)
**Box:** Components: atoms. UI config and brand

## Context

Rich text and lists could not be drawn like the running text beside them. Their line height was fixed. A link in a sentence could not open a new window. The room between list items came only from the space steps, the marker had one colour, and a table's column heads had one look.

## Decision

- **`leading` on `rich-text` and `list`**, the same steps and the same names as on `text`. Left out, both are drawn as before.
- **A rich text link takes `opens`.** It is on the part that is the link, `here` or `new`, because one document holds several links. The words are the block's `newwindowlabel`, as on every block with a link. The rules are those of `outside-link`, from the same code: the address must be allowed, the link carries `rel="noopener noreferrer"`, and it draws the brand's new window symbol. With no words it opens here. The check refuses that use where it can read the link (IR224).
- **The new window symbol takes `iconsize` and `icontone`**, as on `outside-link`, and never changes the height of its line.
- **Bold words read the brand's `--weight-bold`.**
- **The named shape `rich-text` gains `opens`** in a part. It may be left out, so content written before still fits.
- **A finer room between list items is a space step, `1-5`,** half way between steps 1 and 2 unless the brand sets `--space-1-5`. It is given to the list's own `gap`, so a list has no second setting and no brand setting of its own. A use still types no length.
- **`markertone` on `list`** is a step of the tone scale.
- **`headlook: muted` on `table`** draws the column heads small, muted and in the regular weight. Text and rich text in a head take that look, unless the use names their own tone or size. So a head can hold bold words and a link.
- **No setting for the colour of the line under a rich text link.** The brand has one only for links in a navigation, and [0065](0065-a-link-in-a-navigation-may-drop-its-underline.md) keeps it out of running text. The line stays the colour of the words.

## Consequences

- A link opened in a new window from content handed in while the app runs, or from a call's answer, cannot be read by the check. There the block opens it in the same window when the words are missing.
- The links in one rich text share one `newwindowlabel`.
