# 0073. A slice may keep chosen fields in the page's address

**Status:** Proposed, 2026-12-22. Builds "keep a value in the address" of the effects and timing box of [0054](0054-a-fourth-layer-content-language-and-region.md). Adds to [0012](0012-state-slices-keys-and-owners.md) and [0023](0023-state-pieces-tiers-file-and-one-api-cache.md)
**Box:** State: effects and timing, the state registry, UI only

## Context

A list page with filters is one a person bookmarks, shares and reopens. Today `keep` holds a value for one tab or one browser, and nothing writes it where a link carries it. A site has to hand-write the reading, the writing and the history calls, and agents do it differently each time. Such a page can have dozens of fields: words, one of a fixed set, yes or no, numbers kept as typed, and lists of names. A site that already has links must keep them working.

## Decision

### A slice names its fields, a page names its slices

```json
"demo.filters": {
  "purpose": "What the list is narrowed by.",
  "shape": { "query": "string", "areas": ["string"], "low": "string", "offers": "boolean", "open": "boolean" },
  "initial": { "query": "", "areas": [], "low": "", "offers": false, "open": true },
  "address": { "query": "q", "areas": "area", "low": "min", "offers": "offer", "open": { "name": "open", "yes": "1", "no": "0" } }
}
```

```json
{ "name": "list-page", "level": "page", "address": ["demo.filters"] }
```

- `address` on a slice maps a **field** to its **name in the address**. A name alone, or `{ "name", "yes", "no" }` for yes or no. `yes` is `1` and `no` is `0` when left out. A field not listed is never in the address.
- `address` on a page lists the slices whose fields that page's address holds. It also activates their owners, as `activates` does, so the values are there before the page is first drawn.
- Both are declarations. A target with an address honours them. A target with none ignores them, and the slice works as any other.

A field may be words, a number, a whole number, yes or no, one of a fixed set, or a list of words or of a fixed set. A number a person types, such as a lowest price, is best kept as words, so it is written back as typed.

### What is written

- A field at its `initial` value is left out.
- A list is written with commas: `area=north,south`. A comma inside an item is written `\,`, and a backslash `\\`. A backslash before anything else is itself, so links made before this still read.
- A yes or no field is written in the slice's words. A field that starts yes is written as `no` when turned off.
- Names the slices do not own are left as they were, byte for byte, in their order, with the part after `#`. Owned names follow them, in the order the fields are declared.

### What is read

The address is the only source for a field it holds: a name that is missing means `initial`. A value that does not fit the field's shape means `initial`, with no error and nothing said, because anyone can type an address. A list is read without blanks and repeats, and repeated names are joined. For other fields the first name wins. Nothing is rewritten by reading; the next change writes the address cleanly.

Yes or no reads only the two words the slice names.

### When, and history

- **First draw.** The address is read as the slice joins the store, before anything is drawn from it. A server gives the address to the drawer and draws the same page.
- **A change** replaces the current history entry. It never adds one, so Back leaves the page and does not step through every letter typed. An entry is added only by moving to another page, which the site does.
- **Back and Forward** read the address of the entry arrived at.
- **A change of page** reads the new page's slices from the new address.
- A site that changes the query of the page it is on, without moving, tells the layer.
- Browsers limit how often an address may be changed. A write the browser refuses is tried again for a few seconds, then reported.

### With overlays

The overlay stack adds one history entry for each open overlay ([0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md)). That entry is about the overlay, not the filters. So when an entry of the stack is left or arrived at, the address is written from the state instead of read. A filter changed while a dialog is open stays when the dialog closes.

### With `keep` and `shareAcrossTabs`

- A field in the address is never taken from storage: the link says what it shows. `keep` still works for the slice's other fields.
- `shareAcrossTabs` together with `address` is refused. Each tab's address says what that tab shows, and two tabs would rewrite each other's links.

### Never in the address

An address is written to history, server logs, referrers and messages people send. So the check refuses, with no way to switch it off:

- a slice marked `visitor: true` ([0060](0060-the-signed-in-visitor-and-the-gateway.md));
- a field, or a name in the address, that reads as a password, token, secret or one-time code;
- a field an action sets from a call's answer, or from an argument that reads as one of those.

There is no safe form for a visitor-only value here, and no setting allows it. The name test is a net, not a proof: it cannot know that a field called `note` holds a secret. What keeps a secret out is that nothing is written unless a field is listed by name.

Sign-in needs nothing from this. The sign-in step is drawn in place of the page at the same address, so when the visitor returns the fields are read again. A site whose sign-in goes to another address carries the whole address to come back to, query and all.

### Held by the check

IR658 a field or name that cannot be written; IR659 two fields of one page with the same name; IR660 a page that lists what has no `address`; IR661 what may never be in the address; IR662 `address` with `shareAcrossTabs`; IR663 (a warning) a slice with `address` that no page lists.

### Rejected

- **A new `keep: "address"`**: `keep` is for the whole slice, and the address needs a name for each field.
- **The mapping on the page**: the same slice on two pages would be written twice, and could differ.
- **Every slice an owner activates is in the address**: the page tier is about loading, and a slice that is always active would be written onto every page's address.
- **A new history entry for each change**: Back would step through every letter typed.
- **One packed value holding the whole slice**: no link a site already has would work, and nobody could read or edit it.
- **The address together with the kept value**, the address winning where it speaks: a shared link with everything at its default would show the reader's own old filters.
- **Repeated names for lists**: longer, and not what the links this must keep use. They are still read.

## Consequences

- A filtered page is bookmarked, shared and reopened with no code.
- A link to the page with no query shows the starting values, even for a slice that is kept.
- Adding a name to a slice is a promise: renaming it breaks links people hold. Changing `initial` changes what an old link without that name shows.
- Two slices on two different pages may use one name.
- The plan lists each page's address slices, so a live plan carries a change. An older plan has none, and the address is left alone.
- Not decided here: the path of an address holding a value, such as `/item/3`; a sort or a page number needs no more than this.
