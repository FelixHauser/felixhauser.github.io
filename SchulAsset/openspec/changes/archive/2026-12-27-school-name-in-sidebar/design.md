## Context

`showSchool()` in `school.js` already fills in name, address and logo on the admin page and runs again after a change on the page "Schule".

## Decisions

- New marker `data-school-short-name`, filled in by `showSchool()` with `schoolShortName()`. No extra request.
- Sidebar: a long name wraps, so it can be read completely. Phone bar: one line with "…", so the bar stays low; the opened menu shows the whole name.
- Without a name the line takes no space.

## Risks / Trade-offs

- The name appears a moment after the page, when the school is loaded. → Nothing waits for it.
