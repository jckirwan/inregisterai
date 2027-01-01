# 0186. Tables span and open rows, a disclosure can head its part, and chosen files are listed

**Status:** Proposed, 2026-12-31. Built for the web Changed in part by [0205](0205-tables-and-the-schedule-take-more-from-config.md). Changed in part by [0253](0253-tables-with-several-row-headers-no-heads-and-a-sorted-tree.md) and by [0252](0252-records-added-up-in-a-pivot.md).
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms and behaviours. Widens [0068](0068-no-atom-draws-a-control-it-does-not-keep.md) for one atom

## Context

A rebuild of other kits' components found three gaps. A screen reader moving by headings found no part of an accordion. A table had no spans, groups, foot or rows that open. A file field took one file and showed only its name. And a table with no headers passed the check and drew nothing.

## Decision

- **Disclosure `rank`.** The words are a button inside a heading of that rank, with the body under it, as the ARIA accordion pattern has it. No `<details>` is drawn, because a heading inside a `<summary>` is lost to some screen readers. Without a rank nothing changes. `description` is a second line.
- **An exception to 0068.** That button is in the disclosure's `alsoMakes`. It is the atom's one control in another shape, not a second one. The check allows it for this card of the product and no other.
- **Table.** `spans`, `groupspans` with a `groups` slot, a `foot` slot with `footspans`, `lines`, and `detail`: each row takes one block more, drawn under it and shown only while the block is not hidden. The page opens it with a button and the `disclose` behaviour, so the table makes no control.
- **IR247 and IR248.** A table with no headers, and groups that do not fit the columns, are refused.
- **File field.** `multiple`, `folder`, `capture`, and `disabled` with a reason. The browser's own chooser still does the choosing.
- **Listing the files.** `list-files` tells the page the names. `unpick-file` takes one out. The page draws the list from blocks of its own, so the atom makes no control. No file is put in state, so [0158](0158-a-call-may-send-files.md) holds.
- **Size limit and progress** are read by `list-files`: `maxsize` in megabytes, and `sent`, the share of the whole send that the site's own upload code knows. The product still builds no upload protocol. The backend checks each file again.
- **A preview is an atom, `file-preview`.** It reads the file from the field on the page, which it finds by the field's name, and draws it. No address is bound from state, so [0031](0031-content-may-supply-a-picture-address-from-listed-hosts.md) and IR826 stay as they are.

## Weighed

- **A heading with a slot, holding a button.** It needs no exception, but the two lines, the group, the change event and the reason would each be built again round it.
- **A heading inside the summary.** It keeps the browser's part, and the heading is lost to some screen readers.
- **A file field that draws its own list.** Its remove buttons would be controls the atom does not keep.

- **A preview bound as a picture's address.** It would let state name an address, which 0031 keeps to content and answers.

## Stays refused

Pivot tables ([0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md)). A disabled field with no reason ([0024](0024-per-use-looks-are-named-steps.md)).

## What is lost

A disclosure with a rank needs the page to wake before it opens. One without a rank still opens with no script.
