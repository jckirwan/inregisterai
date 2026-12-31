# 0203. A plot draws more looks, writes on its marks and can be zoomed

**Status:** Proposed, 2027-01-01
**Waits for:** the maintainer to accept or refuse it at the merge.
**Box:** Components: atoms. Changes the list of what is not built in [0180](0180-one-plot-atom-draws-charts-from-numbers.md)

## Context

0180 left radar, radial bars, tree maps, flows, zoom and pan out for scope. A rebuild of other kits' charts showed that each one then became a tool's own drawing, with its own colours, no keys and no words a screen reader can reach. None of them was left out for accessibility or safety.

## Decision

- **Still one atom.** `look` adds `radar`, `radial`, `funnel`, `pyramid`, `tree`, `waffle`, `map`, `flows` and `sunburst`. A sunburst reads nested rows, and its table and note say every slice by its path. All draw from the same `rows` and `series`, keep the same table, note and keys, and tell parts apart by pattern as well as colour. No library.
- **A map** draws the GeoJSON each row holds, flat or Mercator, and fills it in four bands, each with its own pattern, strength and line in the key.
- **Settings are named steps and closed lists**: bar width, corners, curves, dashes, grid, axes, log scale, where the key stands, what is written on the marks. No size, colour or angle is typed.
- **A note may follow the pointer in one direction only.** It keeps its edge at the row, so the pointer can still go onto it (WCAG 1.4.13).
- **Cells of one size told apart by tint alone must hold their figures** (`shade: tint` needs `values`), since a tint alone is colour alone.
- **Zoom and pan** are by four buttons the page puts in the slots `zoomin`, `zoomout`, `earlier` and `later` (IR283), by keys, by a pinch and by a drag. The buttons are the single-press way that a pinch or a drag needs (2.5.1, 2.5.7). A wheel zooms only with Control held, so the page still scrolls. The table keeps every row.

## What was weighed

- **A second atom for maps or flows.** It would copy the table, the note and the keys.
- **A plot that draws its own buttons.** An atom makes no other atom (IR721).

## What is not built

A toolbar, an export and a press on a mark that raises an event. Map tiles from another site are not drawn: a map draws only the shapes it is given.
