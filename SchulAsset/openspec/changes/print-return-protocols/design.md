## Context

- `generateRueckgabeprotokoll()` in `doc-generator.js` draws one protocol on one page and saves it as a file.
- Signed protocols are in `rueckgabeprotokoll` (`accepted_at`, `pupil_id`, `signature_url`). A finished return on the page for leavers sets the pupil's `inactive_since` to that day.

## Goals / Non-Goals

**Goals:**
- One click and one print job per day; no family is forgotten without notice.

**Non-Goals:**
- A second layout; storing PDF files; remembering what was printed.

## Decisions

### 1. Same drawing code for one and for many
The drawing part of `generateRueckgabeprotokoll()` becomes its own function that draws on the current page. The single download and the collection both use it, so a printed copy is identical to the single PDF. The font is embedded once.

### 2. Which protocols belong to a day
Signed protocols that were **signed on this day**, or whose pupil **left on this day** (`inactive_since`). The second rule covers families who signed in the portal some days earlier. The first covers a pupil who stays active because of a second iPad.

It can also catch the protocol of a pupil who stays at the school and signed on the same day. That is why the list is shown with check boxes instead of downloading at once.

For a pupil who left on this day only the latest signed protocol is added, not those of iPads returned in earlier years. If it was signed on another day, the list shows that date.

**Alternative:** searching the history for the text "Rückgabe Abgänger". It breaks as soon as the text is changed.

### 3. The day is a day in Germany
Start and end of the day are calculated in the browser's local time and compared with the stored times.

### 4. Signatures are loaded only for the download
The list loads names and missing parts only. The complete rows are loaded when the PDF is made, in portions of 50. If one of them cannot be loaded, no file is made and a message says so: a collection with a missing family would not be noticed.

### 5. Printing on one side
With two-sided printing, two families would share one sheet. A hint next to the button says "einseitig drucken".

## Risks / Trade-offs

- [Two-sided printing] → Hint next to the button.
- [Very long defect description] → A single protocol has one page today; the same limit applies.
- [Protocols signed before `pupil_id` existed] → Found by the day of the signature only.

## Migration Plan

Publish with a new version number. Rollback: revert the commit.
