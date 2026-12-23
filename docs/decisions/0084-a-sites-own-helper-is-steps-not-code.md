# 0084. A site's own helper is a list of steps, not code

**Status:** Proposed, 2026-12-23, #335. Built for the web. Replaces the last point of [0069](0069-a-small-set-of-named-operations-composed-through-args.md) (a site cannot add its own helper) and gives derivations the registry [0054](0054-a-fourth-layer-content-language-and-region.md) promised. Keeps [0008](0008-pages-are-described.md), [0053](0053-only-atoms-are-coded-behaviours-and-live-compositions.md) and [0072](0072-a-shipped-helpers-card-is-the-products-own.md) as they are
**Box:** State: derivations; the registry service: the door

## Context

A site combined the helpers the product ships and could not add its own (IR318). #335 asks for a registry of helper code: a card with worked cases, and one version of the code per platform, each proved at the door. That code would run in visitors' browsers and on servers, so it needs a threat model first.

What was true when this was written:

- **Only the web runs helpers.** The files for Swift, MAUI and Laravel hold brand settings and words. "One version per platform" is one version now, and more work for every site when a platform is added.
- **A helper runs while a page is being drawn, and must answer at once.** It cannot be waited for.
- **The product's helpers already compose.** An arg may be another bind with its own `via`. What is missing is a name for a combination, cases that prove it, and a worked-out value as the first operand (0069 lists that gap).
- **A real calculation is a backend's work.** The maintainer: a real, expensive calculation "would most likely be an API call anyway", and this is there "to prevent adoption friction". That is the reason for it, and its bound.
- **The need is thin here.** In this repository's definition, recipes and registered folders, 61 binds use a helper and 12 nest one in another. No nested one appears, word for word, in two files. `double`, the example for IR318, is `plus` by the same number.
- **A site already has a place for code of its own:** a contract map ([0035](0035-calls-to-other-apis-headers-from-the-site-and-registered-maps.md)). It turns a call's answer into another shape, comes from the site's own build, and its answer is held to a shape.

## Threat model

**What is protected:** a visitor's session, typed words and private answers; the page; the site's server and its secrets; the registry's store, keys and other projects.

**Who may attack:** someone holding a write key; an AI tool misled by what it read; a project on a hosted registry aiming at its neighbours; a site's own author by mistake. Data can attack too: an answer from a backend is an input nobody checked for size.

| Threat | If a helper is code | If a helper is steps |
|---|---|---|
| Reads the page, storage or a session, and sends it away | Yes, unless walled off. The site's content policy does not stop code from an address it allows | There is no step that reads or sends |
| Reads secrets on the site's server | Yes | No |
| Runs at the door, on the machine that holds every project | Yes: proving a case means running it | Only the product's own code runs |
| Never ends | Yes, and a page cannot stop its own thread | Cannot be written: no loop, and no helper that reaches itself |
| Grows until memory is gone | Yes | **Yes, if nothing stops it.** 24 `join` steps, each reading the last one twice, made 33 million letters from one |
| Passes its cases and does something else later | Yes: cases show answers, not behaviour | No other behaviour exists |
| Differs between platforms or days | Yes: a clock, chance, a locale | Only as far as the product's operations do |
| Hides a private value on its way to an address | Yes: the check cannot see inside | The check reads the steps |

## The ways weighed

### A. Code sent through the door, one version per platform

What #335 sketched. For it to be safe, "may not reach" has to be enforced, not asked for, in each place it runs:

- **In the browser.** Under `default-src 'self'` in Chromium 159, `new Function`, WebAssembly, a worker made from text and an inline sandboxed frame were all refused. What did run was a module from the site's own address, and it saw `document`, `fetch` and the clock. So the site would loosen its policy, or run the code with full reach. A worker or a sandboxed frame from an allowed address does wall it off, but answers later, and drawing cannot wait. Taking names like `fetch` away inside a page is not a wall: any object leads back to them.
- **On the site's server.** Node's `vm` is not a security boundary, by its own documentation. A real wall is another process or machine, with a wait for each value drawn.
- **At the door, and in a hosted registry.** Each project draws in a process of its own, but that process has the service's rights and environment. A draw that takes over 15 seconds is given up on, and the process is not stopped. Neither is a wall for a stranger's code. It would need a locked-down machine for each project.
- **Reading the source and refusing bad words** does not hold for JavaScript. Names can be built while it runs.

It can do anything. It cannot be kept to the rule we would write. It also ends the promise that a site never runs code it did not build ([0023](0023-state-pieces-tiers-file-and-one-api-cache.md)).

### B. The card in the registry, the code in the site's own build

As a map works. The code is as trusted as the rest of the site, so nothing new is exposed and no content policy changes. The site's build would run the cases.

It cannot prove a case at the door. It cannot follow live: a changed card waits for a build, and until then card and code disagree. A hosted registry could not draw or check a page that uses one. Each platform needs its own version. Nothing holds the code to being pure.

### C. A list of steps, each one of the product's own operations

The helper is data. Code every platform already has runs it. It is as strong as the operations the product ships, and no stronger.

It cannot:

- make a new value for each item of a list, such as a price times a quantity on every row;
- multiply, divide or round;
- group a list, or total one field of its items;
- take words apart, match a pattern, or work with dates;
- repeat until something is true.

### D. A small checked language, or WebAssembly

A module with nothing handed in can reach nothing, and one file could serve every platform. But the policy test above refused it: every site would have to add `wasm-unsafe-eval`. It can still loop for ever, and stopping it needs a counter compiled in. Lists and groups must be packed and unpacked for each call. Nobody reviewing the change can read it. A language of our own is the parser on every platform that 0008 and 0069 ruled out.

It can do any sum. It cannot be read at the door, and it costs every site a looser policy.

### E. Nothing new

Keep IR318. Nest binds, name a step with a composition's setting, use a map, or ask for an operation. It costs nothing. It cannot give a combination one name, one place to change it and cases of its own, and a tone or a rule used on ten pages is written ten times.

### Against the four questions

Every change answers four questions. The box is the same for all five: State, derivations.

| | Does it come through the service? | Does it make a tool's output easier to control? | Could it be data and not code? |
|---|---|---|---|
| A | Yes, as code | **No.** The check cannot read what a tool wrote, and a tool that may write code will write its own before it looks | No |
| B | **No.** It works only by editing a site's code | **No.** Same, and the door cannot prove it | No |
| C | Yes: `find`, `get`, `register`, and live | **Yes.** A tool picks named parts, every case is run, and each mistake has a code and a fix | Yes |
| D | Yes, as a file nobody can read | **No.** Nobody reviewing it can tell what it does | No |
| E | Nothing to register | In part. A tool writes the same nesting again on each page, and nothing says two of them should agree | Yes |

A, B and D fail and are dropped. C has a cost under the third question: it is one more choice a tool can get wrong. So `find` gives the helpers there are, the site's own first; a copy under a second name is refused (IR327); and what a tool sends without looking leads it to `find`.

### Side by side

| | A | B | C | D | E |
|---|---|---|---|---|---|
| Limits enforced, not asked for | No | No | Yes | Partly | Yes |
| Works under a strict content policy | No | Yes | Yes | No | Yes |
| Safe on a hosted registry | No | Not run there | Yes | With a counter | Yes |
| Proved at the door | By running it | No | Yes | By running it | Nothing to prove |
| Follows live | Yes, as code | No | Yes, as data | Yes, as code | Not needed |
| New work for each platform | Every helper | Every helper | None | A runtime | None |
| Any sum | Yes | Yes | No | Yes | No |

## Decision

**C.** It is the least power that gives a site its own named, proved helper. It is also the way a company already adds a formatter ([0067](0067-formatters-by-name-in-the-content-layer.md)): a card that picks from what the product codes.

### The card

```json
"stock.tone": {
  "purpose": "The tone of a stock count: none, few or enough.",
  "value": "integer",
  "takes": { "few": "integer" },
  "returns": "danger | warning | success",
  "steps": {
    "low": { "@value": "compare", "is": "below", "than": "@args.few" },
    "none": { "@value": "compare", "is": "at-most", "than": 0 },
    "some": { "@steps.low": "match", "to": true, "then": "warning", "else": "success" },
    "tone": { "@steps.none": "match", "to": true, "then": "danger", "else": "@steps.some" }
  },
  "gives": "@steps.tone",
  "cases": [
    { "value": 0, "args": { "few": 5 }, "gives": "danger" },
    { "value": 3, "args": { "few": 5 }, "gives": "warning" },
    { "value": 9, "args": { "few": 5 }, "gives": "success" }
  ]
}
```

A page uses it like any other: `{ "@item.left": "stock.tone", "few": 5 }`.

- **A step is one bind through one helper.** It reads `@value`, `@args` and the steps above it, and nothing else: no state, content, call, event or local value. What a helper needs is handed to it, so its answer depends only on what it was given and the page's language.
- **A step may use a shipped helper or another of the site's own.** No helper may reach itself, by any road. `picture-file` is not allowed: it reads the image registry, so a case could change its answer with no change to the helper.
- **A site's helper has a dot in its name, and a shipped one never does.** A later release can then never take a site's name.
- **There is no field for code.** A card with `code` or `targets` is refused, whoever sends it.

### Limits, held at the door

| Limit | Set to |
|---|---|
| Steps in one helper | 6 |
| Operations once every helper inside is written out | 12 |
| Site helpers inside each other | 1: a helper may use another, which uses only the product's |
| Times an answer may hold the value, one arg, or one thing the card types | 4 |
| Cases in one helper | 1 to 12 |
| One card, with its cases | 4,096 characters |
| Site helpers in one definition | 50 |
| Work the cases of one helper may do | 20,000 |
| One bind on a page, with every helper inside it written out | 24 operations, holding an input 16 times |
| Work for one value on a page that goes through a site's helper | 20 million |

**A helper is for a tone, a label or a count**, so these are small. Of the 72 binds through a helper in this repository's definition and recipes, 60 are one operation, 11 are two, and the largest is four, three deep. The first limits were 16 steps, 64 operations, 50 cases, 8,192 characters and 100 helpers. A security review held the door for 45 seconds inside them, so they were cut.

The fourth limit stops the doubling above. Each operation has a line saying what its answer can hold of what it is handed, and a test holds the lines to real answers. The sum is worked out from the card alone, so it is the same everywhere. **The page works it out too, once for each definition, and gives nothing for a card over a limit**, so a card that did not come through the door is held as well. Each helper is worked out once, however many use it, and a card that is refused is not read further.

**Work is counted, not timed.** A card within its limits can still meet a long list, and a page can put a helper inside itself. So the operations count what they do: an item looked at, two things compared, a letter put together. A clock would make the answer depend on the machine, and a rule for each shape would miss one.

- **At the door**, the cases of each helper share 20,000. Past that they are stopped and the helper is refused (IR324). With 50 helpers, a whole registration can ask for 1 million at most.
- **On a page**, each value that goes through a site's own helper has 20 million of its own, with whatever is nested in it. Past that the one value is empty, the rest of the page draws, and the console names the helper and the page, never the value. One limit for the whole page was tried first: one very long post then emptied every helper after it.
- **The product's own helpers, used straight on a page, have no limit.** They are made quick instead: a group's fields are read once however often it is compared, and long words are sought without reading any letter over and over.

What they cost, on one laptop:

| Tried | Took |
|---|---|
| 50 helpers at the edge of the limits, tried six ways: sorting, comparing groups, looking for words, money signs | Up to 29 ms on top of the check |
| One unit of the dearest operation found (`added`) | 71 billionths of a second, so 1 million is about 71 ms |
| One value that spends all 20 million | 0.03 to 0.55 s |
| Sorting 5,000 names, then filtering them by two tests | Under 2 million |

So helpers add under 100 ms to a registration. **The registration itself takes longer than that:** the check of this repository's definition is about 0.4 to 1 second, with or without a helper, and it holds the process while it runs. That was so before this record.

A page can still ask for a great deal with no helper of its own: 24 compositions that each hand on their setting joined to itself, or a word with a blank in it twice, draw 268 million letters from seven. That was so before this record, and is not changed by it.

### Who may register one

**Any writer**, as for a composition or a formatter. The owner rules guard code. IR903 and IR904 stay as they are, for behaviours: nothing here names a file. 0053 stands with no exception, since no new code enters.

### How the door proves it

1. The shapes: each step is held to the rules a bind is held to today (IR310, IR311, IR317, IR320), from `value` and `takes` to `returns`.
2. The limits, and that nothing reaches itself.
3. **Every case is run**, by the same runner a page uses, with the product's operations. A wrong answer refuses the whole change, naming the case, what it gave and what the card says. A helper is run again when it, or one it uses, changes.
4. The uses. The rules that follow a value look inside the steps, at the place of use: words typed in a card do not reach a text slot (IR201), an icon's name comes from the list in `returns`, and a private value or a secret on its way to an address (IR661). Following only what goes in is not enough, because a step may read `@value.token`, or tell `at` to read the field `token`. The name of a field may also be made while the page runs, from an arg or a `match`. The check cannot say which field that is, so it counts as a secret. Two groups compared whole are read by their shapes, for a yes or no can tell whether a secret was guessed.

| Code | Refuses |
|---|---|
| IR184 | No `purpose`, or a part of a card of any kind that nothing could read |
| IR313 | A case in a language the definition does not have |
| IR318 | No steps, or a field for code |
| IR322 | A step that is not one, reads what it is not handed, or gives another shape |
| IR323 | A helper that reaches itself |
| IR324 | Over a limit: a card, its cases, or one bind on a page |
| IR325 | A case with the wrong answer |
| IR326 | A name with no dot |
| IR327 | The same steps under a second name |

Taking away one a page still uses is refused by the rule for a helper that is not there (IR310).

### How a tool finds one

`find` gives the helpers that fit the words asked, the site's own first, and `get` gives a card. `register` takes `helpers`, by name.

A case is proved once for the web at the door. Another platform proves its operations with the product's cases, and runs the site's cases in its own tests.

### How a release and a live site receive it

- **A release** ships the runner and the operations, never a site's helper. The site's cards are in its own `helpers.json`, and `generate` writes them into `web/definition.json` with the rest.
- **A site following live** gets them in the `definition` key it already follows. The helper and the page that uses it arrive in one value, so neither is ahead. There is no new address, no script and no policy change.
- **A site on a release older than the runner** cannot run one. A site moves to that release before its registry takes its first helper, and the guide and the changelog say so. A page there that uses one does not draw. The door cannot see which release a site runs, so its answer to the first helper says it too.

### When something goes wrong

- **It throws, or gives another kind of value than `returns` says.** The page gives nothing (`null`, as for a value left out). For a throw it says the helper's name once on the console, never the value, nor what the engine said of it. The rest of the page draws.
- **It loops.** It cannot be written.
- **A platform has no version.** No helper has versions. A platform may lack an operation, and then it cannot claim that release: the test that holds the code to `SHIPPED_HELPERS` fails. A site on an older release that meets an operation it does not know is treated as a throw.

### When steps are not enough

The answer is a new operation in the product, with its card, cases and code, as 0069 set. Every site then has it. The likely first ones are to multiply and divide, total a field, and group a list. A calculation is a call to a backend. A map reshapes a call's answer now, but its code is in the site, so it is not a way to add a rule a tool should find.

It does not grow into a language. A condition, a loop, or a step that takes another step's work as a function would each be a new record, and the answer to the wish is one of the three above.

A or D should be opened again only by a new record that shows a real need no small operation meets, and a wall that holds in all four places code would run.

## Consequences

- A site can name, prove and share a rule across pages, with no code and no new trust. A project on a hosted registry can too.
- Some helpers cannot be written, and the site must ask a backend or the product. That is the price of this choice.
- The runner and the limits are in `packages/definition/src/steps.ts`, with no platform in them. Each platform hands in its operations. The check takes the web's, from `packages/web/src/helpers.ts`.
- An operation added to the product needs its line in that file, or it does not compile.
- `IR318` now means a helper with nothing to run.

## Open, for the maintainer

- Whether an owner may lock a helper, as a composition's settings are locked.
- Typed words can still reach a text slot through the product's own `match` or `or`, written on the page. That was so before this record.
