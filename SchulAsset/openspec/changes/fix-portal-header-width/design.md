## Context

The header (`.portal-header` in `portal.css`) is one row: logo, three language buttons, "Abmelden". None of them may shrink, so in German the row needs about 393 px.

## Goals / Non-Goals

**Goals:**
- No sideways movement from 320 px upwards, in German, English and Turkish.
- All header elements stay visible and usable.

**Non-Goals:**
- A new header design; changes to the login, admin or lookup pages.

## Decisions

### 1. Compact header up to 420 px, only with CSS
A media query reduces the header's padding and gaps and the inner spacing of the buttons. The limit is a little above the 393 px needed today. The font size and the height of the buttons stay as they are.

**Alternatives:**
- Two rows: safe, but the header stays on screen while scrolling and would take twice the height on small phones.
- A menu button: hides the language choice, which families need first.
- Hiding the overflow: "Abmelden" would still be cut off.

### 2. The logo takes the rest of the space
The logo gets `min-width: 0` and `object-fit: contain`, aligned left, so it becomes smaller but is never distorted. This also covers another school's wider logo (`school-config.js`).

A trial with these values, without changing the project, had no overflow at 320 px in all three languages; without `object-fit` the logo was squeezed, so it is needed.

## Risks / Trade-offs

- [The logo is small at 320 px, about 90 px wide instead of 138] → Only on the smallest phones; checked with a screenshot.
- [Narrower language buttons are harder to hit] → They become about 5 px narrower, and there is still a gap between them.
- [Very large text set in the phone] → The logo gives way first; extreme settings can still be too wide.

## Migration Plan

Publish the CSS with a new version number. Rollback: revert the commit.
