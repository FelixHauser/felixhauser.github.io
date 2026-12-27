## Why

On narrow phones the header of the family portal is wider than the screen. The button "Abmelden" is partly cut off and the whole page can be moved sideways. Most families will use the portal on a phone, so this should be fixed before the pilot.

Measured in Firefox (pixels too wide):

| Screen width | German | English | Turkish |
|---|---|---|---|
| 320 | 73 | 56 | 66 |
| 360 | 33 | 16 | 26 |
| 375 | 18 | 1 | 11 |
| 390 | 3 | 0 | 0 |
| 412 and more | 0 | 0 | 0 |

The header is the only element that is too wide on the portal's main page.

## What Changes

- **On screens up to 420 px** the header becomes more compact: smaller spaces, narrower language buttons and "Abmelden" button.
- **The logo may shrink** if there is still not enough room. It keeps its proportions.
- Larger screens look the same as today.

Not included: a menu button, other pages, other changes to the design.

## Capabilities

### New Capabilities
- `portal-layout`: the portal fits on narrow phone screens in all languages.

### Modified Capabilities

None. The header still shows the configured logo (`school-config`) and the language buttons (`portal-localisation`).

## Impact

- **Changed code:** `portal.css` only (plus the version number in the HTML pages)
- **Database, Edge Functions, texts:** no change
- **Docs:** `statusquo.md`, `TODO.md`
