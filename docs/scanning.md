# Scanning

The check reads a definition. The scanner reads **ordinary app code** and finds what should have come from the definition. Use it to see how far an app has drifted from the design system, and to stop new drift in a pipeline.

The code is in `packages/scan`. The scanner reads source files as text, with patterns. It is not a full parser, so it can miss things, and it reports what it can read.

## Run it

```sh
bun run scan <folder> [--definition <dir>] [--report <file.html>] [--json] [--fail-on <kind,...>]
```

| Option | What it does |
|---|---|
| `<folder>` | The app code to read. Required. Only one folder at a time |
| `--definition <dir>` | The definition to check the app against. It makes the advice exact: the closest brand setting for a colour, the contract call for a hand-written request. It also runs the definition's own check and prints the result |
| `--report <file.html>` | Also write the health report, one HTML file |
| `--json` | Print the whole result as JSON instead of text |
| `--fail-on <kinds>` | Exit 1 when any of these kinds of finding is present. A comma-separated list of the kinds below. An unknown kind exits 2 |

It needs `generated/registry/shared-list.json`. If that is missing it runs `generate` first.

Try it on the made-up app in `apps/messy-app`:

```sh
bun run scan apps/messy-app --definition definition
```

```text
InRegisterAi scan of apps/messy-app
Files read: 16
From the shared list: 0% of 50 controls and sections on screen

    50  Controls built by hand
   114  Colours typed in  (68 distinct, 15 groups of near-identical ones)
    74  Words typed in
    10  Backend calls written by hand
     3  Likely copies
    21  Accessibility gaps

The definition's own check: 0 errors, 0 warnings

Top findings
  src/components/BillingBanner.tsx:10  A button built by hand: <button>.
      Use the button block.
  src/App.tsx:17  A colour typed in: #f5f6fa.
      Use the setting --color-surface. It is the closest one in the brand files.
  src/components/BillingBanner.tsx:8  Words typed into the screen: "Your trial ends in days. Upgrade now to keep your team's ...".
      Put the words in the words files and use them by key.
  src/components/InviteModal.tsx:8  A backend call written by hand with fetch: POST /api/v2/team/invitations.
      Use the call team.invite from the contract layer.
  src/components/PricingCards.tsx:14  PricingCards in src/components/PricingCards.tsx is 59% the same as PlanCards in src/components/PlanCards.tsx.
      Use the plan-card composite from the shared list in both places.
  src/components/Header.tsx:11  An image with no description.
      Add a short description in alt, or an empty alt if it is only decoration.
  ...
```

Do not copy anything from `apps/messy-app`. It is written to drift on purpose.

## What it finds

| Kind (for `--fail-on`) | What it is |
|---|---|
| `hand-rolled-control` | A control built by hand: a raw `<button>`, an `<a>` or `<span>` styled as one, a click handler on something that is not a control. The advice names the block to use |
| `typed-in-colour` | A colour written into the code. The advice names the nearest brand setting. The report also counts how many are distinct and how many groups are nearly identical |
| `typed-in-words` | Words typed between tags. The advice: put them in the words files and use them by key |
| `hand-written-call` | A backend request written by hand with `fetch` or `axios`. The advice names the contract call that matches its method and path |
| `likely-copy` | A component that is mostly the same as another, with the percentage. The advice names the composition on the shared list that does that job |
| `accessibility-gap` | Things such as an image with no description, or a click handler on an element a keyboard cannot reach |

The line "From the shared list" is the share of controls and sections on screen that come from the shared list, out of those it found.

## The health report

```sh
bun run report
```

This runs `generate`, scans `apps/messy-app` against `definition`, and writes `generated/health-report.html`. Open the file in a browser. It is one self-contained page with these parts: the buttons built by hand, the colours typed in (grouped by how close they are), the likely copies, the definition's own check, what to do next, and how the numbers are worked out.

For your own app:

```sh
bun run scan path/to/your/app --definition definition --report health-report.html
```

The React demo's build also writes a health report of `apps/messy-app` to `apps/react-demo/dist/health-report.html`.

## Use it in a pipeline

Stop new drift by failing the build on the kinds you have cleaned up:

```sh
bun run scan src --definition definition --fail-on hand-rolled-control,typed-in-colour,hand-written-call
```

```text
Blocked. Found: 50 controls built by hand, 114 colours typed in.
```

The exit code is 1 when a listed kind has findings, and the message goes to standard error. Start with kinds that are at zero, and add more as you fix them. `--json` gives every finding as data for a script or an AI tool: each has `kind`, `file`, `line`, `what` and `instead`.

See also [accessibility](accessibility.md) for the gate that measures the blocks themselves.
