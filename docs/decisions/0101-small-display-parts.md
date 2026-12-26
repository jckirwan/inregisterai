# 0101. A picture from this site, dates by a short form, and rows that overlap

**Status:** Accepted, 2026-12-26, with the merge of #394. Issue #375. Changes a line each of [0031](0031-content-may-supply-a-picture-address-from-listed-hosts.md), [0048](0048-where-a-link-opens-quiet-edges-short-text-buttons-and-pictures-from-answers.md) and [0067](0067-formatters-by-name-in-the-content-layer.md), and adds to [0024](0024-per-use-looks-are-named-steps.md)
**Box:** Components: atoms (`image`, `row`); Content, language and region: formatters

## Context

Sites rebuilt from the registry could not draw some ordinary things. A product photo the site serves itself was refused, because a picture's address had to be `https:` on a listed host. Dates could not be written short, as "25 Dec 2026", "Dec 25" or "3:40 PM". A few small round pictures could not sit partly over each other.

## Decision

- **A picture from content or from a call's answer may be a path on this site:** one `/` first, never `//`, no scheme, no backslash, space or control character. It is the rule the check already holds for the `path` format (IR137). It needs no entry in `pictureHosts`. Alt text is still required, and a picture is still never typed into a page. Every other address is refused as before. So a picture from an answer can be drawn with no host listed, and IR832 is retired.
- **A formatter kind `date`** writes a day or a moment. `shows` is `date` (the default), `day-month` or `time`, and `display` is `short` (the default) or `long`. The product gives `date`, `day-month` and `time`. A day with no time is the same day everywhere. A moment is written in the time zone of whatever draws it, as the `date-time` atom does. "2 hours ago" stays `relative-time`.
- **A row may overlap its items** by a step of the space scale (`overlap`). It is for small pictures side by side, such as the people on a task. Each item after the first starts that far over the one before, and they stay on one line. It takes a step, never a length, and there is still no margin setting. Things a person presses must not overlap: the WCAG gate measures the room round each target.
- **A real colour that comes from data is not a setting.** 0024 stands: a setting never takes a colour. A colour that is a fact about a thing, such as the colour of a product, is shown as a picture of it, with the colour's name as its alt text.

## Consequences

- A site's own photos are drawn with the `image` atom, not with the `avatar`.
- A path is only as safe as the site it is on: the browser asks this site for it, as it does for any picture there.
- A date in a server drawn page can read differently in the browser when the two are in different time zones, as with `date-time`.
