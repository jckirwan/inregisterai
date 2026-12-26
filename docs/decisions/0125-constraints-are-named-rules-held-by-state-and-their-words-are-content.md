# 0125. Constraints are named rules held by state, and their words are content

**Status:** Accepted, 2026-12-26, #391. Built, all six steps of the order to build: see [As built](#as-built) for where it differs. Builds the constraints and messages boxes of [0054](0054-a-fourth-layer-content-language-and-region.md). Replaces three parts of it, for constraints only: "A field names its constraints", that a company can add a rule of its own code, and a pattern as a rule. Keeps [0105](0105-rules-on-a-field-are-settings-the-browser-checks.md)
**Box:** State: constraints (and the state registry's door); Content, language and region: messages

## Context

[0054](0054-a-fourth-layer-content-language-and-region.md) splits validation in two. The rule lives in state. The words live in content. It asks for a closed list, a message for each rule, and the browser's own validation underneath.

Today a site can say a little:

- A field may say `required`, `kind`, `min`, `max`, `minlength`, `maxlength` and `digits`. The browser checks them, and `text-field` shows its `invalid` words.
- When an action is asked for, the contract layer reads the fields by name, marks the ones the call needs as required, and lets the browser judge them.
- `day-refusal` is a helper that works out why a day cannot be picked. It is a rule written as a derivation.

So there is no way to say "the two passwords match" or "not in the past". A value that does not come from a field, such as an action's args, the address, storage or another tab, is held only to its shape.

## Decision

### A closed list of rules, coded once

Each rule has a card, one pure function and cases, as a helper has. No rule holds words.

| Rule | Takes | Fits |
|---|---|---|
| `required` | nothing | text, number, yes or no, list |
| `min-length`, `max-length` | `length` | text, list |
| `digits`, `email`, `url` | nothing | text |
| `at-least`, `at-most` | `min`, `max` | number, day |
| `not-past` | nothing | day |
| `matches` | `field`, another input of the same action | any |
| `open-day` | `days`, the closed days with their reasons | day |
| `file-type`, `file-size` | `types`, `bytes` | the files of a `file-field` |

There is no pattern rule and no formula, as [0008](0008-pages-are-described.md) and [0105](0105-rules-on-a-field-are-settings-the-browser-checks.md) say. A new shape of value is a new named rule in the product.

`not-past` uses the day where the person is, as the calendar does ([0086](0086-a-calendar-is-one-coded-grid-and-two-recipes.md)).

`open-day` may name a reading call for its days. It reads the API cache ([0011](0011-one-doorway-to-the-backend.md)) and copies nothing into state. It never waits: with no answer yet it refuses nothing, and the backend checks again.

### A site names its rules in state

A constraint is one name for one rule and its arguments. It is written in a state owner's file and registered through the door like the rest of the contract. An action or a slice says what its values **must** be, by name.

```json
// definition/state/signup.json
{
  "purpose": "Starting a free trial.",
  "constraints": {
    "signup.long-password": { "rule": "min-length", "length": 12 },
    "signup.same-password": { "rule": "matches", "field": "password" },
    "signup.need-password": { "rule": "required" }
  },
  "actions": {
    "signup.start": {
      "purpose": "Starts a free trial with what was typed.",
      "call": "signup.start",
      "must": {
        "password": ["signup.need-password", "signup.long-password"],
        "again": ["signup.same-password"]
      }
    }
  }
}
```

A slice says it the same way: `"must": { "day": ["booking.from-today"] }`.

The page says nothing new. A field is matched by its `name`, as it is sent today:

```json
{ "text-field": { "name": "password", "kind": "password", "label": "@signup.password" } }
```

### Where a rule is judged

- **An action's inputs**, before its call and before its `sets`. The fields and the args are judged together, so a value in args is held too. One refusal and nothing is called or set. The outcome is `invalid`, as today.
- **A slice**, by the store, on every write. A write that does not fit keeps the old value, marks the field and is reported. An action sets all its values or none. A value read back from storage, another tab or the address that does not fit becomes the starting value, as with a shape.
- **With the browser's own validation.** Where a field is on the page, the rule becomes the input's attribute, or its custom validity, and the browser shows the words. The custom words are cleared as soon as the value changes.

The judging is part of the framework-free core. It holds no words. Whoever draws gives it a function from a rule to words.

Rules are not security. The backend checks again.

### Messages are words, found by name

A message is a word like any other. For `signup.long-password`, the page looks for:

1. `constraint.signup.long-password`, the words for this one name, then
2. `constraint.min-length`, the words every use of the rule shares.

The rule's arguments fill the blanks, written by the formatters for the reader's region. A word with number forms picks by that number.

```json
// definition/words/en.json
{
  "constraint.min-length": { "one": "Type at least {length} character.", "other": "Type at least {length} characters." },
  "constraint.required": "Fill in this field.",
  "constraint.signup.same-password": "The two passwords do not match."
}
```

A day that `open-day` refuses says the day's own reason, when it has one.

A `required` constraint needs words. A field's own `required` setting, and a field a call needs, keep the browser's words, as today.

### How they reach a running site

`constraints` and `must` are part of the contract, so they travel with the slices and actions they are on. If [0124](0124-a-site-follows-an-index-and-fetches-what-changed.md) is agreed, that is `def:app`. The words travel as words do.

A changed constraint is taken live. An owner whose `open-day` names a call the build lacks keeps what it was built with, as 0124 says of an action's call.

## Turned down

- **Settings on each field.** This is how [0105](0105-rules-on-a-field-are-settings-the-browser-checks.md) began, and it stays for what one input can say. As the only way it fails: args, the address, storage and other tabs are never held, `matches` has no home, and one rule is written again on every field.
- **The field names its constraints.** The same rule would then be listed on the field and on the action, and a page that forgets it sends the value unchecked.
- **Words inside the rule.** [0054](0054-a-fourth-layer-content-language-and-region.md) rules it out: every language would need its own rule.
- **A site's own rule code.** The registry runs none ([0069](0069-a-small-set-of-named-operations-composed-through-args.md)). A company registers its own names, arguments and words. A rule the list cannot say waits for a product rule, or for a helper code registry.
- **A schema library.** It would be a second language for shapes, with its own messages.

## What the check holds

At the door, for every writer:

- `must` names a constraint that exists, on an input the action takes or sends, or on a field of the slice.
- A constraint names a listed rule, gives exactly its arguments, and fits the type of the value it is on.
- `matches` names another input of the same action. It is not allowed on a slice, where two values could never be changed one at a time.
- Every constraint in use has a word, its own or the rule's, in every language. The word's blanks are the rule's arguments.
- A slice's starting value fits its rules.
- A word under `constraint.` that nothing uses is a warning, as other unused words are (IR214).
- A warning when a field's own `min`, `max`, `minlength`, `maxlength` or `digits` disagrees with the rule on the action the check can see it sends to. Both are checked, so the stricter one wins.

Contract rules take the next codes in 6xx. Word rules take the next in 2xx.

## Definitions already written

Nothing changes. `constraints` and `must` are new and optional. Field settings and their `invalid` words work as before. `day-refusal` stays, so `date-range` draws the same. `migrate upgrade` has nothing to do.

## Order to build

1. Cards and functions for `required`, the two lengths, `digits`, `email`, `url`, `at-least`, `at-most` and `matches`.
2. `constraints` and `must` on actions, the check's rules, messages from words, and judging in the contract layer. State and messages ship together: neither is done alone.
3. `must` on slices, at the store and where values are read back.
4. `not-past` and `open-day`. Then `calendar` and `date-range` may name the constraint, and a new page has no need of `day-refusal`.
5. `file-type` and `file-size`.
6. `field-error` shows a refused field's message in the brand's look, so it does not rest on the browser's bubble.

## As built

All six steps are built. Where the build differs from the text above:

- **An empty start is not refused.** A slice that starts with no words, `false` or an empty list may have a rule it does not meet yet, since that is how a form begins. IR682 is said of a starting value that is not empty, and not of `not-past`, since whether a day has passed depends on when the check runs.
- **A field's starting value is always taken at run time.** Only the fields a write changes to something else are judged. So no rule can refuse the clearing of a slice, a sign-out above all, and `visitor.screen` has the last word on what is held.
- **A value from another tab that does not fit is left out**, as one that does not fit the shape is. The tab keeps its own value.
- **A word's blanks are some of the rule's arguments**, not all of them. A message need not say the number. `{field}` cannot be filled, since an input's name is not words, and `{types}` is not filled.
- **A host that runs an action with no words**, such as its own button, gets the constraint's name as the reason, and no message is put on the field.
- **Closed days listed in state have no reason of their own.** A reason is words. Each reason is its own constraint with its own word. A day from a call says the call's reason.
- **`open-day` may also give `from`**, another input of the same action, so that no range passes over a closed day. This is what `day-refusal` does with its `from`.
- **`calendar` and `date-range` name a constraint by binding it.** A page writes `"unavailable": "@constraint.<name>.days"` or `"min": "@constraint.<name>.min"`. Neither recipe changed, and a page that binds none draws as before. For days from a call, the page binds its data from the same call. `day-refusal` stays.
- **A file rule is on the file field's name**, whether or not the call takes that name, since a file is never part of a call. It judges the type the browser gives, which comes from the file's name, and the size. **The backend must check both again.** A file with no type is refused.
- **`field-error` needs no text.** While its field is refused it shows the constraint's words.

## Consequences

- One place says what a value must be, and it holds for every writer, not only for a person typing.
- A form's words follow the registry live, in every language.
- Phone and server targets get the list when they get the contract layer. Until then only the web judges.
- A rule that only a backend can know is still the call's answer, shown in a `field-error`.
