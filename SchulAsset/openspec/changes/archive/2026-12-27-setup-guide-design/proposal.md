## Why

The test plan has a professional layout with letterhead, drawn diagrams and screenshots. The four setup guide files (`SETUP.md`, `SETUP_EN.md` and their PDFs) still look like plain technical notes. Marçal wants them to follow the same rules.

## What Changes

- **PDF layout as in the test plan:** Helvetica Neue, school logo and school address in the header, name and role of the author, fine table lines, no shaded boxes.
- **Title page part:** subtitle, author line and date in both languages.
- **Diagrams:** the three automatic diagrams are drawn anew without crossing lines. New ones for the order of an update and the choice of a way to move.
- **Screenshots** of SchulAsset with invented data at the steps of part 3 and part 5.
- **Prompts instead of CSV files:** a new appendix with three prompts for small files with invented pupils, Lehrkräfte and iPads for the trial run.
- **Words instead of emojis** for the two markings ("Vorsicht", "Nicht erprobt").
- The steps themselves, their order and their numbers stay the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `setup-guide`: rules for layout, author, pictures and prompts.

## Impact

- `SETUP.md`, `SETUP_EN.md`, `SETUP.pdf`, `SETUP_EN.pdf`, new folder `setup-images/`.
- No change in the app, the database or the website files. The new folder does not have to be uploaded to a web space.
