# 0103. Where a disabled button's reason shows, when there is no room for it

**Status:** Proposed. Choice 2 is built, 2026-12-26, in issue [#375](https://github.com/jckirwan/inregisterai/issues/375).
**Box:** Components: atoms (`button`, `toggle-button`)

## Context

[0024](0024-per-use-looks-are-named-steps.md) says a disabled control needs a `reason`, "shown beside it and spoken" (IR215). [0095](0095-a-button-named-by-a-label-and-three-more-small-looks.md) lets a brand put it below or beside. Both keep it on the screen.

An icon button in a toolbar has no room for a line of words. Tools that met this left the button enabled, or drew a bare icon. Both are worse for people than a reason shown on request.

A pager is already served. The `pagination` recipe with `keepends` draws a quiet arrow in place of the link on the first and last page. It is not a control, so it needs no reason.

## The choice

1. **Keep the rule as it is.** A toolbar gives each disabled button room for its words.
2. **Show the reason on request, for a button drawn as its icon alone (proposed).** With `iconframe` or `iconalone`, the reason is tied to the button for a screen reader as now. It is drawn in a small box on hover, on keyboard focus and on touch press. The box stays while the pointer is over it and Escape closes it (WCAG 1.4.13). The button stays focusable. No new setting: the frame says there is no room.
3. **A setting, `reasonshows: request`, on any button.** More freedom, and any button may hide why it is off.
4. **No reason where the place makes it plain.** The check cannot tell what is plain, so it is not proposed.

## What accepting 2 would change

- 0024's "shown beside it" would hold for buttons with words, and become "shown on request" for a button with only its icon.
- A person who cannot hover, focus or press would not see it. A dashed edge still marks the button as off.

## As built

- The box is drawn as a tooltip's note is, with the brand's `--tip-*` settings, in the browser's top layer. It opens under the button, since a tooltip opens above it.
- Focus and a touch press show it at once. A resting pointer shows it after `--tip-wait`. It stays while the button has focus, or while the pointer is on the button or the box. Escape closes it, and so does a press elsewhere. A box opened by touch stays after the finger lifts.
- It is any focus, not only keyboard focus. That is the more open of the two, and the record did not say.
- `iconalone` counts only with an icon to show. `toggle-button` does the same with `iconalone`.
- `--reason-place` does not move it.
- A disabled icon button that a site already draws loses the line under it and shows the box in its place.
