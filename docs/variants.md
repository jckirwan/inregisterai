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

A set with no `as` gives bare names, such as `quiet`. Keep bare names for your own product's looks. Every set the product ships says `as` (`shadcn` or `mui`). Give a set of another library's looks an `as` too.

Upgrading a definition that uses the shipped looks by their old bare names: `migrate upgrade <definition folder> --write` rewrites them. It lists a variant bound to content, which a person changes where the value is made.

`shadcn-toggle-variants` gives the toggle button `shadcn.ghost`, with no fill and no edge. A page that wants only the icon drawn adds `iconalone`, and the label stays as the name a screen reader says:

```json
{ "toggle-button": { "label": "#bold", "variant": "shadcn.ghost", "iconalone": true, "content": [{ "icon": { "name": "bold" } }] } }
```

A composition may have a variant set too. Its variants set the composition's own settings, and the drawer hands them to the parts that read them by binding, as an atom takes its own. The same guard holds: only a setting that takes a step of a scale, or a flag that changes only how it is drawn.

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
- A variant sets looks only: settings that take a brand scale, and flags that change only how the block is drawn (`drawn`). A flag that changes what a block does, such as `open`, `disabled` or `stacking`, is IR175.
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

A variant may only set a setting the block already takes, and only to a step of the setting's scale, a fixed choice or a boolean. Never a colour, a length, a shadow or any CSS.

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
