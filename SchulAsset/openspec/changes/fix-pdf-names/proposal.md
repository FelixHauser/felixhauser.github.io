## Why

Many families at the school have names with letters such as ş, ğ, ı, İ or Ł. The PDF documents cannot write them:

- **Leihvertrag and Schadenmeldung:** the download stops with an error, no PDF.
- **Verlustmeldung, Übergabe- and Rückgabeprotokoll:** a PDF is created without any error, but with a **wrong name**: "Yıldız-Şahinoğlu" becomes "Y1ld1z-^ahinolu".

The same happens with descriptions written in Turkish, and an emoji or a name copied from a Mac file (ü stored as u + ¨) also stops the first two documents.

In the signed Leihvertrag the parent's name is also printed directly above the line "Unterschrift Schulleitung", so it looks as if the parent had signed for the school.

Both must be right before the pilot, because these are signed documents.

## What Changes

- All five documents use an open font that is stored in the project and contains all Latin letters (also Greek and Cyrillic).
- Letters outside the font (emoji, Arabic) appear as an empty box. They no longer stop the document.
- In the Leihvertrag the parent's name moves next to "Unterschrift Schüler/in und Erziehungsberechtigte", in brackets.
- The contract file itself is **not** changed; the text families sign stays the same.

Not part of this change: the right person on old damage and loss reports (own item in `TODO.md`).

## Capabilities

### New Capabilities
- `pdf-documents`: names and texts in all generated PDF documents are written correctly.

### Modified Capabilities
- `contract-versions`: where the parent's name stands in the signed Leihvertrag.

## Impact

- `doc-generator.js`, `leihvertrag/versions.js`, `check-contract.js`; small changes at the download buttons in `portal.js`, `views/ipad-detail.js`, `views/meldungen.js`.
- New folder `fonts/` with two font files and their licence (about 830 KB), loaded only when a PDF is made.
- One more library, `@pdf-lib/fontkit` 1.1.1, also loaded only when needed.
- No database change, nothing to deploy in Supabase.
