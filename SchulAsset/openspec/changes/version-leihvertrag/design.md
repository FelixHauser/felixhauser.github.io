## Context

- `portal.html` contains the placeholder summary as fixed HTML (marked "PLACEHOLDER").
- `acceptTerms()` in `portal.js` stores `terms_version: '1.0'`, the guardian's data and the signature image in `terms_acceptance`.
- `generateLeihvertrag()` always loads `document_templates/Leihvertrag_2.1_fillable.pdf` and ignores `terms_version`.
- The pupil's name is not stored with the signature. The download from the history takes it from the iPad's current assignment.
- All rows so far are test data.

## Goals / Non-Goals

**Goals:**
- What is signed is what was shown, and it can be reproduced at any time.
- A new contract version can be published without programming.

**Non-Goals:**
- An editor or upload in the admin area; collecting new signatures from families who already signed; translated contracts.
- A judgement on whether a drawn signature is legally sufficient.

## Decisions

### 1. Versions are files in the project, not rows in the database
```
leihvertrag/
  versions.js          list of versions: id, first day in SchulAsset; and which one is current
  checksums.json       fingerprints of all published files (written by check-contract.js)
  2.1_2025/vertrag.md  text for the screen
  2.1_2025/vertrag.pdf fillable PDF
```
This matches the decision for the school details (`school-config.js`). Git keeps every version with its date.
**Alternative:** Supabase Storage with an upload page. More comfortable, but it needs storage rules, protection against overwriting and a PDF field check in the browser, for something that changes about once a year.

### 2. Text and PDF are two files of the same version
The PDF cannot be read comfortably on a phone, so the screen shows the text file. The first text is taken from the official PDF, word for word. The app cannot prove that both say the same: **a person compares them once per version.** The portal also links to the blank PDF of the same version, so families can read the original before signing.

### 3. A small display function instead of a library
`contract-text.js` supports headings, paragraphs, numbered points and lists. Everything is escaped before it becomes HTML. The placeholders `{schueler}`, `{adresse}`, `{schule}`, `{seriennummer}` and `{erziehungsberechtigte}` are filled with the family's data.

### 4. The version is fixed when the dialog opens
The version that was loaded and shown is stored, not "the current one" at the moment of signing. If the text cannot be loaded, the dialog says so and the button stays disabled.

### 5. Names are stored with the signature
New columns on `terms_acceptance`: `pupil_first_name`, `pupil_last_name`, `pupil_address`. They follow the project rule that names are written into history as text. The existing rule lets a family insert its own row, so no policy change is needed.
**Alternative:** storing the finished PDF. It would be the strongest proof, but at 125 KB per contract the free database fills up noticeably with 1000+ iPads. Fixed files, stored names and stored signature give the same document.

### 6. Existing rows ("1.0")
They stay as they are and are test data. A download for a version that is not in the list shows "Für diese Version gibt es keine Vorlage" instead of producing a wrong document. If a row has no stored name, the PDF is only produced while that assignment is still the current one.

### 7. Protection against later changes
`check-contract.js` compares all files with `checksums.json`. New versions are added; a changed or missing published file stops `bump-version.sh` with an explanation. It also checks that the current version exists, that the version id appears in the text, and that the PDF has all form fields.

### 8. The signatures go on the signature line
Until now the image was placed next to the page number and distorted. The position belongs to the layout of a PDF, so it is part of the version's entry in `versions.js`. The image is fitted without distortion.

## Risks / Trade-offs

- [Text and PDF differ] → Comparison by a person per version; link to the PDF in the dialog.
- [Four pages are long on a phone] → Clear headings and a scrolling area; it is what families sign.
- [Pages are published before the SQL was run] → Signing would fail. The SQL comes first in the tasks; the new columns do not disturb the old pages.
- [Someone edits a published version anyway] → The check stops the upload; git shows the change.

## Migration Plan

1. Run the SQL (adds three empty columns). 2. Compare the text. 3. Publish the pages. Rollback: revert the commit; the columns can stay.

## Decided by Marçal (2026-12-26)

- **One signature field is enough, and both sign in it.** An instruction above the field asks the pupil (left) and a parent or guardian (right) to sign in the same box. This matches the PDF, which has one line for both. The app cannot check that there are two signatures. The line of the Schulleitung stays empty.
- **A new version only applies to the future.** Families who already signed are never asked to sign again because of a new version; their conditions stay valid as long as the pupil is at the school.
- **A replacement iPad is a new contract.** The family reads and signs the version that is current then. A signature never applies to a text that was not shown.
