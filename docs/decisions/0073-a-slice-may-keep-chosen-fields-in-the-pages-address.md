# 0073. A slice may keep chosen fields in the page's address

**Status:** Accepted, 2026-12-22, with the merge of #353. Builds "keep a value in the address" of the effects and timing box of [0054](0054-a-fourth-layer-content-language-and-region.md). Adds to [0012](0012-state-slices-keys-and-owners.md) and [0023](0023-state-pieces-tiers-file-and-one-api-cache.md)
**Box:** State: effects and timing, the state registry, UI only

## Context

A list page with filters is one a person bookmarks, shares and reopens. Today `keep` holds a value for one tab or one browser, and nothing writes it where a link carries it. A site has to hand-write the reading, the writing and the history calls, and agents do it differently each time. Such a page can have dozens of fields: words, one of a fixed set, yes or no, numbers kept as typed, and lists of names. A site that already has links must keep them working.

## Decision

### A slice names its fields, a page names its slices

```json
"demo.books": {
  "purpose": "What the list is narrowed by.",
  "shape": { "query": "string", "authors": ["string"], "from": "string", "signed": "boolean", "available": "boolean" },
  "initial": { "query": "", "authors": [], "from": "", "signed": false, "available": true },
  "address": { "query": "q", "authors": "author", "from": "from", "signed": "signed", "available": { "name": "available", "yes": "1", "no": "0" } }
}
```

```json
{ "name": "list-page", "level": "page", "address": ["demo.books"] }
```

- `address` on a slice maps a **field** to its **name in the address**. A name alone, or `{ "name", "yes", "no" }` for yes or no. `yes` is `1` and `no` is `0` when left out. A field not listed is never in the address.
- `address` on a page lists the slices whose fields that page's address holds. It also activates their owners, as `activates` does, so the values are there before the page is first drawn.
- Both are declarations. A target with an address honours them. A target with none ignores them, and the slice works as any other.

A field may be words, a number, a whole number, yes or no, one of a fixed set, or a list of words or of a fixed set. A number a person types, such as a first year of printing, is best kept as words, so it is written back as typed.

### What is written

- A field at its `initial` value is left out.
- A list is written with commas: `author=austen,eliot`. A comma inside an item is written `\,`, and a backslash `\\`. A backslash before anything else is itself, so links made before this still read.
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

An address is written to history, server logs, referrers and messages people send. So the check follows every route a value can take through the definition, and refuses, with no way to switch it off, any route that ends in a field kept in the address and starts at one of these:

| Starts at | Refused |
|---|---|
| A call's answer: an action's `result.`, a page's `data.`, and anything filled from either | Whenever the definition hands it on |
| The visitor's own: a slice marked `visitor: true` ([0060](0060-the-signed-in-visitor-and-the-gateway.md)), and the answer of a call that is the visitor's | Always, also when a person picks it from a control |
| A secret: a path, field or argument that reads as a password, token, secret or one-time code, and what is typed in a password field (below) | Always |
| Owner code: anything a slice or an action of an owner with `code` holds | Always, because the check cannot read code |

A slice marked `visitor: true` may not have `address` at all, and no field or name in the address may read as a secret.

The routes followed: an action's `sets`; `runs` and their `with`, through any number of actions, circles included; binds nested in groups, lists, helper `args` and word blanks; a whole answer, group, slice or set of arguments passed on; state read by a `runs` argument or by a page; settings, `reach`, slot content and local values of compositions; events a composition raises; and the arguments of every event on a page. A value is followed with everything above and below it, so one marked field marks the group that holds it.

**A password field** is a block whose `kind` (or `type`, in a company's own atom) is `password`, whose `autocomplete` is `current-password`, `new-password` or `one-time-code`, or whose `field` or `name` reads as a secret. The settings are the ones the block is drawn with: written on it, set by `reach`, or handed in through a composition's settings. A variant sets looks only, so it cannot set them. Where a setting is bound to something the definition cannot work out, the words that source may hold are used, and where those are not a closed list, what the block itself allows. So a text field whose `kind` could be anything counts as a password field. A `field` or `name` that cannot be worked out is not judged.

**Parts tied by name** share what they hold: a `suggestions` setting and the block with that `name`, a `for` setting and the block with that `field`, across the whole page, and parts tied by handle. So a field offering the visitor's own suggestions, or with a hint that shows their data, may not fill the address.

**What a person picks is theirs.** An event from a control carries what the control holds: its settings and words, what is inside its slots, and the parts it points at, or that point at it, by handle. A public answer in there may go to the address this way, because the person chose it: a filter whose choices come from a call works. The visitor's own, a secret and owner code still may not. The check does not ask whether an event needed a person, so a public answer in a control that raises an event by itself also passes.

**Not followed**, so these are promises the check does not make:

- A secret under a name that does not say so, in a value a person types. The name test is a net, not a proof. What keeps a secret out is that nothing is written unless a field is listed by name.
- Which values `when` shows or hides.
- Content, which is the definition's own or what the site hands in.
- The site's own code, which can run any action with any value, or write the store. It is outside the door.

There is no safe form for a visitor-only value here, and no setting allows it.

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
- A button drawn once for each item of a call's answer cannot hand that item to a field in the address: the definition would be passing the answer on. Offer the choices in a control, such as a select or tabs, and take what its event carries.
- A link to the page with no query shows the starting values, even for a slice that is kept.
- Adding a name to a slice is a promise: renaming it breaks links people hold. Changing `initial` changes what an old link without that name shows.
- Two slices on two different pages may use one name.
- The plan lists each page's address slices, so a live plan carries a change. An older plan has none, and the address is left alone.
- Not decided here: the path of an address holding a value, such as `/book/3`; a sort or a page number needs no more than this.
