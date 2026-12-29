# Files for a WordPress site

`generate` can write what WordPress needs from your definition, so nobody writes a block type or a colour list by hand. **It writes files only.** There is no plugin yet: something in WordPress has to register the blocks, draw their forms and ask for their HTML.

Name the target in `inregister.json`:

```json
{ "targets": ["web", "wordpress"] }
```

| File | What it is |
|---|---|
| `wordpress/blocks.json` | The compositions offered to editors, the ones left out with the reason, and the pictures, icons, routes and brands a form picks from |
| `wordpress/blocks/<name>/block.json` | The block type, `inregister/<name>` |
| `wordpress/blocks/<name>/form.json` | Its fields and its slots |
| `wordpress/blocks/slot/block.json` | One slot of a block that has several |
| `wordpress/themes/<brand>.json` | The brand's settings, for WordPress's own blocks |

They need WordPress 6.6 or later, for version 3 of `theme.json`. That is a default, not a decision: which versions a plugin supports is still open.

## Which compositions are offered

Each one an editor can use by itself. It is worked out from the card, so there is no list to keep. These are left out, and `blocks.json` says why for each:

- one that a page opens, such as a dialog,
- the frame of a whole page,
- one whose events only a page can answer, and that keeps no value of its own,
- one with a required setting no form can edit, such as a list of anything.

An optional setting no form can edit is left out of the form, and named in its `skipped`. To offer editors fewer blocks, use WordPress's own list of allowed blocks.

## What a block holds

Two attributes, `props` and `text`, as [the drawing service](hosted-drawing.md#ask-it) takes them. One attribute for each setting would run into WordPress's own names, such as `align` and `style`. WordPress offers no colour, size or class on the block: its look comes from the brand.

## How each value is edited

| The card's setting | `control` | What the editor does |
|---|---|---|
| Text, a number, yes or no | `text`, `number`, `switch` | Types it or switches it |
| One of a list, or a step of a scale | `choice` | Picks from `options` |
| A registered picture, an icon, a route, a brand | `choice` | Picks from the list in `blocks.json` that `from` names. Only what can be drawn is in it |
| An address (`format: address`) | `link` | Picks a post or types an address |
| An object with `src` and `alt` | `picture` | Picks from the media library, which fills in the size where `size` is true. The site's host must be in `pictureHosts` |
| An object | `group` | Fills in its `fields` |
| A list of plain values | `list` | Adds, removes and moves an `item` |
| A list of objects | `rows` | Adds, removes and moves rows of `fields` |
| `key` in a row | `made` | Nothing. The form makes one, unique in its list, and never changes it |

A setting that is an address but says only that it is text gets a text box. Give it `"format": "address"` on its card to get a link picker. An `id` is typed, since a backend may know it.

## How slots are filled

| The block has | In WordPress |
|---|---|
| One slot | Its inner blocks are the slot |
| Several slots | One `inregister/slot` block for each, with the slot's `name` |
| A slot that goes with the items of a list, such as the panels of tabs | One `inregister/slot` block for each row, with the row's `key`. The form's `each` says which list, and which field is the key |

Ask for what is in a slot like this:

- An InRegisterAi block becomes a block in the slot.
- Anything else, such as a paragraph, becomes a place, `{ "place": "words-1" }`, with a name used once in the block. The site puts its own HTML there after the answer comes. That HTML never goes to the service.
- Where `words` is false, only InRegisterAi blocks may go in the slot, since it is drawn once for each item of a list.

## A brand in WordPress's own blocks

`themes/<brand>.json` has the brand's colours, fonts, text sizes and spaces as presets, and the look of the page, headings, links and buttons. Each value is the live setting with this build's value behind it, such as `var(--color-action, #2447F9)`. So on a page that has the brand's stylesheet, a brand change and a dark side reach WordPress's own blocks with no new file.

Use it as a style variation in a theme's `styles/` folder, or hand it to WordPress with the `wp_theme_json_data_theme` filter.
