# Variants

A variant is a named look for one block: a quiet badge, a card with its own room, a switch with a strong off track. It is a bundle of the block's own settings, and every value in it is a step of a brand scale. Record: [0063](decisions/0063-a-variant-is-a-named-look-for-one-block.md).

## Why

A page can set steps use by use, but then each use repeats the same bundle and nothing names it. A variant names it once. Because a variant holds only steps, the brand still owns every colour, size and shadow, so switching brand restyles every variant ([0059](decisions/0059-a-brand-is-a-whole-look-never-one-per-part.md) holds).

## A variant set

A variant set is a card of kind `variants`. It names one block and lists its variants.

```json
{
  "name": "shadcn-badge-variants",
  "kind": "variants",
  "block": "badge",
  "as": "shadcn",
  "purpose": "The shadcn/ui badge looks.",
  "variants": {
    "secondary": { "settings": { "wash": "muted" } },
    "destructive": { "settings": { "wash": "danger" } },
    "outline": { "settings": { "wash": "clear", "outline": "faint" } }
  }
}
```

MUI works the same way: `mui-chip-variants` gives the tag `mui.filled` and `mui.outlined`, and `mui-button-variants` gives the button `mui.text`, `mui.outlined` and `mui.contained`.

## Names within a set

A set may say `"as": "<name>"`, a short lower-case name. Its looks are then picked as `"<name>.<variant>"`, and by no other name. So the badge set above gives `shadcn.secondary`, and two libraries may both give `default`: `shadcn.default` and `antd.default` sit side by side ([0070](decisions/0070-a-variant-is-asked-for-within-its-sets-name.md)).

A set with no `as` gives bare names, such as `quiet`. Keep bare names for your own product's looks. Every set the product ships says `as` (`shadcn`, `mui` or `ir`). Give a set of another library's looks an `as` too.

Upgrading a definition that uses the shipped looks by their old bare names: `migrate upgrade <definition folder> --write` rewrites them. It lists a variant bound to content, which a person changes where the value is made.

`shadcn-toggle-variants` gives the toggle button `shadcn.ghost`, with no fill and no edge. A page that wants only the icon drawn adds `iconalone`, and the label stays as the name a screen reader says:

```json
{ "toggle-button": { "label": "#bold", "variant": "shadcn.ghost", "iconalone": true, "content": [{ "icon": { "name": "bold" } }] } }
```

A composition may have a variant set too. Its variants set the composition's own settings, and the drawer hands them to the parts that read them by binding, as an atom takes its own. The same guard holds: only a setting that takes a step of a scale, or a flag that changes only how it is drawn.

## The sets that ship

34 of the 81 atoms have a set. `shadcn` and `mui` name the library whose looks a set gives. `ir` is for the product's own looks, where no library has a name for them.

| Atom | Looks |
|---|---|
| `amount` | `ir.stat`, `ir.total`, `ir.quiet` |
| `avatar` | `mui.circular`, `mui.rounded`, `mui.square` |
| `badge` | `shadcn.secondary`, `shadcn.destructive`, `shadcn.outline` |
| `bar` | `mui.regular`, `mui.dense` |
| `button` | `mui.text`, `mui.outlined`, `mui.contained`, `shadcn.default`, `shadcn.outline`, `shadcn.secondary`, `shadcn.ghost`, `shadcn.destructive`, `shadcn.link` |
| `card` | `shadcn.panel` |
| `checkbox` | `mui.standard`, `shadcn.labelled` |
| `date-field` | `mui.outlined`, `mui.filled`, `mui.standard`, `mui.small` |
| `date-time` | `ir.stamp`, `ir.strong` |
| `divider` | `ir.accent`, `ir.strong` |
| `field-label` | `mui.form-label`, `shadcn.label` |
| `heading` | `shadcn.h1`, `shadcn.h2`, `shadcn.h3`, `shadcn.h4` |
| `icon` | `mui.action`, `mui.primary`, `mui.secondary`, `mui.error`, `mui.success`, `mui.warning` |
| `image` | `ir.rounded`, `ir.circle`, `ir.thumb`, `ir.framed` |
| `link` | `mui.body2`, `mui.text-secondary`, `mui.error` |
| `list` | `mui.dense`, `shadcn.list` |
| `number-field` | `mui.outlined`, `mui.filled`, `mui.standard`, `mui.small` |
| `outside-link` | `mui.body2`, `mui.text-secondary`, `mui.error` |
| `overlay` | `mui.dialog`, `mui.full-screen`, `shadcn.dialog`, `shadcn.sheet` |
| `quote` | `ir.pull`, `ir.aside` |
| `radio` | `mui.standard`, `shadcn.labelled` |
| `ratio-box` | `ir.rounded`, `ir.tile`, `ir.upright` |
| `rich-text` | `ir.article`, `ir.fine-print` |
| `select` | `mui.outlined`, `mui.filled`, `mui.standard`, `mui.small` |
| `stack` | `ir.panel`, `ir.inverse`, `ir.floating` |
| `switch` | `mui.standard`, `shadcn.labelled` |
| `table` | `mui.medium`, `mui.small`, `shadcn.table` |
| `tag` | `mui.filled`, `mui.outlined` |
| `text` | `mui.body1`, `mui.body2`, `mui.caption`, `mui.subtitle1`, `mui.subtitle2`, `mui.overline`, `shadcn.lead`, `shadcn.large`, `shadcn.small`, `shadcn.muted` |
| `text-area` | `mui.outlined`, `mui.filled`, `mui.standard` |
| `text-field` | `mui.outlined`, `mui.filled`, `mui.standard`, `mui.small`, `shadcn.tight` |
| `time-field` | `mui.outlined`, `mui.filled`, `mui.standard`, `mui.small` |
| `toggle-button` | `shadcn.ghost` |
| `video` | `ir.rounded`, `ir.upright` |

## Atoms with no set, and why

A named look earns its name when it sets more than one thing, or sets it for a use people know. For the other 47 atoms it would only rename a step. A site may still register a set of its own for one that takes a step.

| Atom | Why no set |
|---|---|
| `announce` | It draws nothing. It speaks to a screen reader. |
| `audio` | The browser draws its player, and the card has no look to set. |
| `brand-section` | Its look is the brand it puts round its content. What it sets itself is room. |
| `busy` | Its size and thickness are steps, and its marks are one closed `look`. No kit has a named set of those. |
| `code-sample` | The brand draws it, and the card has no look to set. |
| `colour-field` | The browser draws it. Its one setting is its tap size, which the steps name already. |
| `colour-panel` | Which parts it shows is what is asked for, not a look. Its one size is a step already. |
| `columns` | It sets room and place, which belong to the page that lays them out. |
| `container` | It sets a width and room, which belong to the page. |
| `data-tree` | Its looks are the ones of the field it opens from, and `layout` and `density` are each one step. A named set would only rename them. |
| `day-grid` | The brand draws the days. Its one setting is its tap size, which the steps name already. |
| `dial` | It has one closed `look` for what it is, a ring, hues or a clock. No kit has a named set of those. |
| `disclosure` | The brand draws its words, its arrow and its room. Its one setting is its tap size. |
| `embed` | What it shows is another site's. Its shape and corner are the steps already. |
| `field-error` | The brand draws every error alike, so a person knows one at sight. |
| `field-group` | Framed or bare is its own `look`. What is left is room. |
| `field-hint` | The brand draws every hint alike. |
| `figure` | It holds a picture and its caption. The picture takes the look. |
| `file-field` | Drawn as a button it takes a step of the emphasis, which is a named look already. Drawn as a field the browser draws it. |
| `file-preview` | It is a small picture of a chosen file, and the card has no look to set. |
| `form` | It draws nothing of its own. |
| `gradient-field` | The brand draws its line and its stops, and the card has no look to set. |
| `highlight` | The brand draws every mark alike, so a mark means one thing. |
| `inline-code` | Its one look setting is its weight, and the steps name that already. |
| `key` | The brand draws every key alike, and the card has no look to set. |
| `layer` | It sets where blocks sit on each other, not how anything looks. |
| `masonry` | It sets room and place, which belong to the page. |
| `meter` | Its colour says what is measured. Its thickness, corners, finish and arc are each one setting a page picks for one reading. |
| `option` | The control that holds it draws it. |
| `option-group` | It sets only the room between its options. |
| `placeholder` | Its shape is what it stands for, and the brand draws it. |
| `plot` | Its shape is its own `look`, and each series takes a data colour, which says what is measured. |
| `progress` | Its thickness, corners, finish and arc are each one setting a page picks for one task. |
| `qr-code` | A camera reads it, so it has one look. |
| `region` | Its links take a closed `look` of their own. What is left is room. |
| `rich-text-editor` | The brand's field settings draw its box. What is left is size and state, which are not looks. |
| `row` | What it holds takes a closed `look` of its own. What is left is room and place. |
| `schedule` | The brand draws its days and its hours. An entry takes a data colour, which says whose it is. |
| `scroll-box` | Framed or bare is its own `look`. What is left says what it fades into and how wide its content is. |
| `segment-field` | Its looks are the brand's field settings and `look`, shared with the other fields. No kit has a look of its own for the parts |
| `skip-link` | One link a page, drawn by the brand. Its one setting is its tap size. |
| `slider` | The brand draws its line and its thumb. It sets only its width and its tap size. |
| `spacer` | It draws nothing. Its size is a step already. |
| `status-dot` | Its shape says its state, and its fill is one step of the data colours. |
| `suggestions` | The browser draws the list. |
| `term-list` | The brand draws it, and the card has no look to set. |
| `watermark` | The brand draws its ink, and the card has no look to set. |

`packages/check/test/variant-coverage.test.ts` holds both tables: every atom is in one of them, and never in both. A new atom needs a set or a line here.

## Looks that are not variants

Some looks need a setting the block did not have, not a variant. These are settings, each a step or a fixed choice, so a variant or a page may use them: `unseen` (words read aloud and not drawn), `overhang` on a layer, `labelplace: inside` on a text field, the `track` look of tabs, `panelgap` on tabs, `closeemphasis` on a dialog, `closebutton: none` and `description` on a toast. A brand that draws a count and a chip at two heights sets `--tag-height` apart from `--badge-height`.

## Registering one

There are two ways in. Both reach the same check.

A variant set ships as a recipe ([recipes](recipes.md)). Name its `blocks` folder in `registerFrom` in `inregister.json`, such as `"../recipes/shadcn-badge-variants/blocks"`.

Or send the card over MCP, in `cards` of `register`, the same call that takes a page or a composite. A recipe's card works as it is.

```json
{
  "cards": [
    {
      "name": "acme-badge-variants",
      "kind": "variants",
      "block": "badge",
      "purpose": "The badge looks for our product.",
      "variants": { "quiet": { "settings": { "wash": "muted" } } }
    }
  ]
}
```

It goes through the one door, so it needs the same key or sign-in as any write, and a refused card writes nothing and keeps the version. An accepted one is written to `variants/<name>.json`, the block gets its `variant` setting at once (a page in the same call may use it), and every site following `/live` restyles. `find` lists the set with its block and its looks, and `get` gives its card.

The door adds a few rules of its own:

- The name is lower-case letters, digits and hyphens, at most 64, and is not the name of a block or a page.
- The card holds `name`, `kind`, `block`, `purpose`, `variants` and an optional `as`, and nothing else. A variant holds `purpose` and `settings` only.
- At most 64 KB (counted in bytes), 64 variants, and 32 settings in a variant; at most 128 registered sets in a registry and 128 registered variants for one block.
- A variant sets looks only: settings that take a brand scale, the `look` of a field (`outlined`, `filled` or `underlined`), and flags that change only how the block is drawn (`drawn`). A `bare` field is not among them, since it needs a placeholder on the use. A flag that changes what a block does, such as `open`, `disabled` or `stacking`, is IR175.
- A variant cannot take the name of a look the block already has in its own card, and a set shares its name with no other card, in any order.
- Remove a set with `removeCards`, giving its name. Removing a block removes the sets registered for it. A set from a recipe or the library is not removed here.
- A set the owner names in `registerFrom` wins over a registered set of the same name.
- A set can be replaced only if it was registered this way. A set that came from a recipe or the library is not yours to replace: register a set with another name. Two sets cannot give one block the same full name (IR174).
- A value that is not a step the setting takes is IR175, so no CSS can get in through a variant: the brand still owns every value.

## Picking one

A use writes the look's name, with the set's `as` in front where it has one. The block gets a `variant` setting whose steps are its variant names, so an unknown name is IR105. A setting the use gives itself wins over the variant's.

```json
{ "badge": { "label": "#plans.new", "variant": "shadcn.secondary" } }
```

## The guard

A variant may only set a setting the block already takes, and only to a step of the setting's scale, the look of a field, or a boolean that changes only how it is drawn. A field drawn in a look that a variant gives is held to the brand's floors, as one that says `look` is. Never a colour, a length, a shadow or any CSS.

| Code | What it refuses | Fix |
|---|---|---|
| IR174 | A set for a block that is not registered, a setting the block does not take (or `variant` itself), a variant name or `as` that is not a plain lower-case name, or a full name two sets both give. | Name a registered block, use a setting the block accepts, give one of the sets its own `as`. |
| IR175 | A variant that holds a typed-in value, or a name its scale does not have. | Use a step of the scale the setting takes. The fix lists them. |
| IR105 | A use that names a variant the block does not have. | Use one of the block's variant names. |

`examples/mistakes/variant-with-a-raw-colour.json` shows IR175.

## Room and the tap floor

A variant may make a row compact only where nothing in it is pressed. A pressable target keeps the 24px floor ([0029](decisions/0029-tap-targets-the-aa-floor-and-a-brand-choice.md)).

## Readability floors

Floors still apply. A pale border or a faint off track is drawn darker where the floor needs it, so a variant can sit a little away from a library that draws it paler. That is on purpose. In a side by side with a library, the pale edge of a button, a field or a select is the largest difference left, for this reason.
