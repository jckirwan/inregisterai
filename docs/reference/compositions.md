# Compositions and pages

This page is written by `bun run docs` from the definition. Do not edit it by hand: change the definition and run the command again.

A composition is described as data: a list of placed blocks, with no code of its own. A page is a composition with a route. This definition has 13 compositions and 7 pages. The coded blocks they use are in [blocks](blocks.md).

## Compositions

| Name | Level | Purpose |
|---|---|---|
| [atom-example](#atom-example) | molecule | Shows one atom: its name, what it is for, and a live example of it. |
| [demo-shell](#demo-shell) | template | The frame of the demo app, a made-up product built from the registry. Its own bar names the product, links its screens and leads back to the site. A note under the bar says it is a sample, so nobody takes its plans or people for real ones. |
| [empty-state](#empty-state) | molecule | Says that there is nothing to show yet, and what to do about it. A symbol, a heading, a few words and, if wanted, a button, all centred in a dashed box. |
| [explainer-step](#explainer-step) | molecule | One step of an explanation: a title and a few words, with an example that shows the step. |
| [page-shell](#page-shell) | template | The frame every page of the product's own site sits in. A bar across the top names the product and links the site's pages, then, after a line, the demo app built from the registry and an example health report. It marks the main area as a region and lets a keyboard user skip to it. |
| [person-row](#person-row) | molecule | One person in a team, with their role. |
| [plan-card](#plan-card) | molecule | Shows one plan and lets the person choose it. |
| [pricing-table](#pricing-table) | organism | Shows the plans side by side so someone can pick one. |
| [sample-note](#sample-note) | organism | Says at the top of a demo page that it is a sample screen for a made-up company, drawn from the registry, so nobody takes its plans or people for real ones. |
| [select-field](#select-field) | molecule | A select with its label, tied together by a handle, so it can be used more than once on a page with no id typed in. |
| [signup-form](#signup-form) | molecule | Asks for a name, a company and an email, and starts a sign-up. |
| [signup-panel](#signup-panel) | organism | Invites someone to start a free trial. |
| [team-list](#team-list) | organism | Lists the people in a team and lets someone invite another. |

## Pages

| Name | Route | Purpose |
|---|---|---|
| [atoms-page](#atoms-page) | `/atoms` | Shows every atom, group by group, each with a live example. |
| [home-page](#home-page) | `/demo/signup` | The demo app's sign-up screen: what the product does, beside the form to start a free trial. |
| [how-it-works-page](#how-it-works-page) | `/how-it-works` | Explains how the system works, step by step, with a live example for each step. |
| [landing-page](#landing-page) | `/` | The front door: what InRegisterAi is for, the three kinds of drift it stops, how it works, the same blocks in three brands, and how to start on the free tier. |
| [pricing-page](#pricing-page) | `/demo/pricing` | The demo app's plans screen: the plans to choose from, then answers to the usual questions. |
| [starting-from-a-scan-page](#starting-from-a-scan-page) | `/starting-from-a-scan` | Directions for someone who has run the scanner on their own app: how to run it, how to tell it what is shared, how to block new drift in CI, and where each kind of finding would live in InRegisterAi. |
| [team-page](#team-page) | `/demo/team` | The demo app's team screen: the people in the team, with how many of the plan's seats they use. |

## Compositions in detail

### atom-example

Shows one atom: its name, what it is for, and a live example of it.

- **Level:** molecule
- **Other names:** none
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [inline-code](blocks.md#inline-code), [text](blocks.md#text), [divider](blocks.md#divider)
- **Defined in:** `definition/compositions/atom-example.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `name` | plain | yes | The atom's name, as it is written in a page. |
| `what` | plain | yes | What the atom is for. |

**Slots:** `example`

### demo-shell

The frame of the demo app, a made-up product built from the registry. Its own bar names the product, links its screens and leads back to the site. A note under the bar says it is a sample, so nobody takes its plans or people for real ones.

- **Level:** template
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [skip-link](blocks.md#skip-link), [navbar](blocks.md#navbar), [text](blocks.md#text), [link](blocks.md#link), [sample-note](#sample-note), [region](blocks.md#region)
- **Defined in:** `definition/compositions/demo-shell.json`

**Slots:** `main`

### empty-state

Says that there is nothing to show yet, and what to do about it. A symbol, a heading, a few words and, if wanted, a button, all centred in a dashed box.

- **Level:** molecule
- **Other names:** none
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [icon](blocks.md#icon), [heading](blocks.md#heading), [text](blocks.md#text)
- **Defined in:** `definition/compositions/empty-state.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `rank` | any | `1`, `2`, `3`, `4` | no | The rank of its heading. Left out, it is 2. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | Says what is empty. |
| `message` | plain | yes | Says why, or what to do next. |

**Slots:** `action`

### explainer-step

One step of an explanation: a title and a few words, with an example that shows the step.

- **Level:** molecule
- **Other names:** none
- **Drawn by:** web
- **Made from:** [columns](blocks.md#columns), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text)
- **Defined in:** `definition/compositions/explainer-step.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `min` | any | `wide`, `full` | yes | With wide, the example sits beside the words when there is room. With full, it always sits under them. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The name of the step. |
| `body` | plain | yes | A few short sentences that explain the step. |

**Slots:** `example`

### page-shell

The frame every page of the product's own site sits in. A bar across the top names the product and links the site's pages, then, after a line, the demo app built from the registry and an example health report. It marks the main area as a region and lets a keyboard user skip to it.

- **Level:** template
- **Other names:** none
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [skip-link](blocks.md#skip-link), [navbar](blocks.md#navbar), [image](blocks.md#image), [text](blocks.md#text), [link](blocks.md#link), [divider](blocks.md#divider), [outside-link](blocks.md#outside-link), [region](blocks.md#region)
- **Defined in:** `definition/compositions/page-shell.json`

**Slots:** `main`

### person-row

One person in a team, with their role.

- **Level:** molecule
- **Other names:** none
- **Drawn by:** web
- **Made from:** [row](blocks.md#row), [text](blocks.md#text), [badge](blocks.md#badge)
- **Defined in:** `definition/compositions/person-row.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `person` | { id: string, name: string, role: any } |  | yes |  |

### plan-card

Shows one plan and lets the person choose it.

- **Level:** molecule
- **Other names:** none
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [button](blocks.md#button)
- **Defined in:** `definition/compositions/plan-card.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `plan` | { id: string, name: string, features: list of string } |  | yes |  |
| `picked` | boolean |  | no |  |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `chooseLabel` | plain | yes | What the choose button says. |

### pricing-table

Shows the plans side by side so someone can pick one.

- **Level:** organism
- **Other names:** none
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [columns](blocks.md#columns), [plan-card](#plan-card)
- **Defined in:** `definition/compositions/pricing-table.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `plans` | list of { id: string, name: string, features: list of string } |  | yes |  |
| `chosenPlan` | string |  | no | The id of the plan the person chose, if any. |
| `rank` | any | `1`, `2`, `3`, `4` | no | The rank of its heading. Give 1 when it is the title of the page. Left out, it is 2. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The headline. |
| `intro` | plain | yes | One line under the headline. |
| `chooseLabel` | plain | yes | What each choose button says. |

### sample-note

Says at the top of a demo page that it is a sample screen for a made-up company, drawn from the registry, so nobody takes its plans or people for real ones.

- **Level:** organism
- **Other names:** none
- **Drawn by:** web
- **Made from:** [alert](blocks.md#alert), [text](blocks.md#text)
- **Defined in:** `definition/compositions/sample-note.json`

### select-field

A select with its label, tied together by a handle, so it can be used more than once on a page with no id typed in.

- **Level:** molecule
- **Other names:** `labelled-select`
- **Drawn by:** web
- **Made from:** [stack](blocks.md#stack), [field-label](blocks.md#field-label), [select](blocks.md#select)
- **Parts a use can set:** `choice` ([select](blocks.md#select)). Write `<handle>.<setting>` on the use, such as `choice.name`
- **Defined in:** `definition/compositions/select-field.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `name` | string |  | yes | The name the value is sent under. |
| `value` | string |  | no | The value of the option picked to start with. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `label` | plain | yes | The name of the field. |

**Slots:** `options`

### signup-form

Asks for a name, a company and an email, and starts a sign-up.

- **Level:** molecule
- **Other names:** none
- **Drawn by:** web
- **Made from:** [form](blocks.md#form), [stack](blocks.md#stack), [text-field](blocks.md#text-field), [row](blocks.md#row), [button](blocks.md#button)
- **Defined in:** `definition/compositions/signup-form.json`

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `nameLabel` | plain | yes | Label for the name field. |
| `companyLabel` | plain | yes | Label for the company field. |
| `emailLabel` | plain | yes | Label for the email field. |
| `submitLabel` | plain | yes | What the button says. |

### signup-panel

Invites someone to start a free trial.

- **Level:** organism
- **Other names:** none
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [signup-form](#signup-form)
- **Defined in:** `definition/compositions/signup-panel.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `rank` | any | `1`, `2`, `3`, `4` | no | The rank of its heading. Give 1 when it is the title of the page. Left out, it is 2. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The headline. |
| `intro` | plain | yes | One line under the headline. |
| `nameLabel` | plain | yes | Label for the name field. |
| `companyLabel` | plain | yes | Label for the company field. |
| `emailLabel` | plain | yes | Label for the email field. |
| `submitLabel` | plain | yes | What the button says. |

### team-list

Lists the people in a team and lets someone invite another.

- **Level:** organism
- **Other names:** none
- **Drawn by:** web
- **Made from:** [card](blocks.md#card), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [person-row](#person-row), [row](blocks.md#row), [text-field](blocks.md#text-field), [button](blocks.md#button)
- **Defined in:** `definition/compositions/team-list.json`

**Settings**

| Name | Type | Choices | Needed | What it does |
|---|---|---|---|---|
| `people` | list of { id: string, name: string, role: any } |  | yes |  |
| `rank` | any | `1`, `2`, `3`, `4` | no | The rank of its heading. Give 1 when it is the title of the page. Left out, it is 2. |

**Words**

| Name | Shape | Needed | What it is for |
|---|---|---|---|
| `title` | plain | yes | The headline. |
| `inviteLabel` | plain | yes | Label for the invite field. |
| `inviteButton` | plain | yes | What the invite button says. |

## Pages in detail

### atoms-page

Shows every atom, group by group, each with a live example.

- **Level:** page
- **Route:** `/atoms`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [page-shell](#page-shell), [band](blocks.md#band), [container](blocks.md#container), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [row](blocks.md#row), [outside-link](blocks.md#outside-link), [columns](blocks.md#columns), [atom-example](#atom-example), [link](blocks.md#link), [rich-text](blocks.md#rich-text), [code-sample](blocks.md#code-sample), [inline-code](blocks.md#inline-code), [quote](blocks.md#quote), [list](blocks.md#list), [term-list](blocks.md#term-list), [amount](blocks.md#amount), [date-time](blocks.md#date-time), [table](blocks.md#table), [disclosure](blocks.md#disclosure), [divider](blocks.md#divider), [key](blocks.md#key), [highlight](blocks.md#highlight), [hidden-text](blocks.md#hidden-text), [button](blocks.md#button), [icon-button](blocks.md#icon-button), [toggle-button](blocks.md#toggle-button), [close-button](blocks.md#close-button), [skip-link](blocks.md#skip-link), [text-field](blocks.md#text-field), [field-label](blocks.md#field-label), [number-field](blocks.md#number-field), [text-area](blocks.md#text-area), [select-field](#select-field), [option](blocks.md#option), [checkbox](blocks.md#checkbox), [radio](blocks.md#radio), [switch](blocks.md#switch), [slider](blocks.md#slider), [date-field](blocks.md#date-field), [time-field](blocks.md#time-field), [file-field](blocks.md#file-field), [colour-field](blocks.md#colour-field), [select](blocks.md#select), [field-hint](blocks.md#field-hint), [field-error](blocks.md#field-error), [field-group](blocks.md#field-group), [option-group](blocks.md#option-group), [form](blocks.md#form), [suggestions](blocks.md#suggestions), [badge](blocks.md#badge), [tag](blocks.md#tag), [progress](blocks.md#progress), [meter](blocks.md#meter), [busy](blocks.md#busy), [placeholder](blocks.md#placeholder), [status-dot](blocks.md#status-dot), [announce](blocks.md#announce), [image](blocks.md#image), [icon](blocks.md#icon), [avatar](blocks.md#avatar), [figure](blocks.md#figure), [video](blocks.md#video), [audio](blocks.md#audio), [layer](blocks.md#layer), [overlay](blocks.md#overlay), [bar](blocks.md#bar), [masonry](blocks.md#masonry), [card](blocks.md#card), [brand-section](blocks.md#brand-section), [region](blocks.md#region), [scroll-box](blocks.md#scroll-box), [ratio-box](blocks.md#ratio-box), [spacer](blocks.md#spacer), [dialog](blocks.md#dialog), [tooltip](blocks.md#tooltip), [accordion](blocks.md#accordion), [breadcrumb](blocks.md#breadcrumb), [pagination](blocks.md#pagination), [alert](blocks.md#alert), [empty-state](#empty-state), [popover](blocks.md#popover), [menu](blocks.md#menu), [drawer](blocks.md#drawer), [lightbox](blocks.md#lightbox), [sortable-list](blocks.md#sortable-list), [tabs](blocks.md#tabs), [combobox](blocks.md#combobox), [navbar](blocks.md#navbar), [sidebar](blocks.md#sidebar)
- **Defined in:** `definition/pages/atoms.json`

- **Content key:** `atoms`

### home-page

The demo app's sign-up screen: what the product does, beside the form to start a free trial.

- **Level:** page
- **Route:** `/demo/signup`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [demo-shell](#demo-shell), [columns](blocks.md#columns), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [list](blocks.md#list), [signup-panel](#signup-panel)
- **Defined in:** `definition/pages/home.json`

- **Content key:** `home`

### how-it-works-page

Explains how the system works, step by step, with a live example for each step.

- **Level:** page
- **Route:** `/how-it-works`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [page-shell](#page-shell), [band](blocks.md#band), [container](blocks.md#container), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [explainer-step](#explainer-step), [code-sample](blocks.md#code-sample), [pricing-table](#pricing-table), [card](blocks.md#card), [signup-form](#signup-form), [columns](blocks.md#columns), [brand-section](blocks.md#brand-section), [signup-panel](#signup-panel), [team-list](#team-list), [plan-card](#plan-card), [row](blocks.md#row), [outside-link](blocks.md#outside-link)
- **Defined in:** `definition/pages/how-it-works.json`

- **Content key:** `how-it-works`
- **Data:** `plans` from the call `plans.list`, `people` from the call `team.list`

### landing-page

The front door: what InRegisterAi is for, the three kinds of drift it stops, how it works, the same blocks in three brands, and how to start on the free tier.

- **Level:** page
- **Route:** `/`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [page-shell](#page-shell), [band](blocks.md#band), [container](blocks.md#container), [stack](blocks.md#stack), [columns](blocks.md#columns), [wordmark](blocks.md#wordmark), [heading](blocks.md#heading), [text](blocks.md#text), [row](blocks.md#row), [outside-link](blocks.md#outside-link), [mosaic](blocks.md#mosaic), [quote](blocks.md#quote), [drift-picture](blocks.md#drift-picture), [change-story](blocks.md#change-story), [layers-picture](blocks.md#layers-picture), [brand-section](blocks.md#brand-section), [badge](blocks.md#badge), [pricing-table](#pricing-table), [card](blocks.md#card), [form](blocks.md#form), [field-label](blocks.md#field-label), [colour-field](blocks.md#colour-field), [button](blocks.md#button), [list](blocks.md#list), [code-sample](blocks.md#code-sample)
- **Defined in:** `definition/pages/landing.json`

- **Content key:** `landing`
- **Data:** `plans` from the call `plans.list`

### pricing-page

The demo app's plans screen: the plans to choose from, then answers to the usual questions.

- **Level:** page
- **Route:** `/demo/pricing`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [demo-shell](#demo-shell), [pricing-table](#pricing-table), [stack](blocks.md#stack), [heading](blocks.md#heading), [accordion](blocks.md#accordion), [disclosure](blocks.md#disclosure), [text](blocks.md#text)
- **Defined in:** `definition/pages/pricing.json`

- **Content key:** `pricing`
- **Data:** `plans` from the call `plans.list`

### starting-from-a-scan-page

Directions for someone who has run the scanner on their own app: how to run it, how to tell it what is shared, how to block new drift in CI, and where each kind of finding would live in InRegisterAi.

- **Level:** page
- **Route:** `/starting-from-a-scan`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [page-shell](#page-shell), [band](blocks.md#band), [container](blocks.md#container), [stack](blocks.md#stack), [heading](blocks.md#heading), [text](blocks.md#text), [explainer-step](#explainer-step), [code-sample](blocks.md#code-sample), [term-list](blocks.md#term-list), [row](blocks.md#row), [link](blocks.md#link)
- **Defined in:** `definition/pages/starting-from-a-scan.json`

- **Content key:** `starting-from-a-scan`

### team-page

The demo app's team screen: the people in the team, with how many of the plan's seats they use.

- **Level:** page
- **Route:** `/demo/team`
- **Other names:** none
- **Drawn by:** web
- **Made from:** [demo-shell](#demo-shell), [columns](blocks.md#columns), [stack](blocks.md#stack), [busy](blocks.md#busy), [alert](blocks.md#alert), [team-list](#team-list), [card](blocks.md#card), [heading](blocks.md#heading), [text](blocks.md#text), [meter](blocks.md#meter), [link](blocks.md#link)
- **Defined in:** `definition/pages/team.json`

- **Content key:** `team`
- **Data:** `people` from the call `team.list`
