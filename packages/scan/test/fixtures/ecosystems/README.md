# One sample per ecosystem

Each folder holds the same five controls written in that ecosystem's own syntax:

1. a `div` with a click handler and nothing else,
2. a `div` with a click handler, a key handler and a tab stop,
3. a `button`, inside whatever that ecosystem uses to decide whether to show it,
4. a text field with a label set through a binding or a plain attribute,
5. a text field with no label.

`ecosystems.test.ts` holds every folder to the same findings as `react`. Template syntax that is not a control (conditions, loops, wrapper tags, comments, interpolations) is in each sample on purpose, and must add no finding.
