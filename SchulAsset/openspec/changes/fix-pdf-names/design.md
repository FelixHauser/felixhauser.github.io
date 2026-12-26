## Context

`doc-generator.js` makes five documents. Leihvertrag and Schadenmeldung fill a PDF template with pdf-lib; the other three are drawn with jsPDF. Both use the built-in font Helvetica, which only knows Western European letters. pdf-lib stops at an unknown letter, jsPDF silently writes a wrong one.

Tried out before writing this (Node, same library versions, real templates): with the font below, all test names came out right in both libraries: Turkish, Polish, Czech, Croatian, Romanian, Vietnamese, Greek, Cyrillic.

## Goals / Non-Goals

**Goals:** correct names and texts in all five documents; parent's name at the right line; same look as today.

**Non-Goals:** Arabic script or emoji; translating the PDFs; the right person on old damage and loss reports.

## Decisions

### 1. Font: Liberation Sans, stored in the project
Same letter widths as Arial/Helvetica, so the layout stays as it is. The licence (SIL Open Font License) allows this use; the licence file is stored next to the fonts. It has all Latin letters except nine very rare historical ones.
- *Not Google Fonts by link:* the font would come from another company's server each time.
- *Two files, regular and bold (about 410 KB each).* The few italic lines (small print in the footer) become regular.

### 2. Load only when a PDF is made
Font and `@pdf-lib/fontkit` (needed by pdf-lib for own fonts, fixed version 1.1.1) are loaded at the first download and kept until the page is closed. The portal does not get slower for families who only look at their iPad.
If loading fails, no document is made and the usual download message appears. There is no fallback to the old font: a wrong name in a signed document is worse than a message.

### 3. Only the used letters go into the file
Both libraries store only the letters that are needed. A Leihvertrag stays around 140 KB instead of 360 KB.

### 4. Clean the text first
One helper joins split letters (u + ¨ becomes ü, as in names from Mac files) before the text goes into a PDF. Letters the font lacks are shown as an empty box. The original text stays complete in the app.

### 5. The three jsPDF functions become asynchronous
They must wait for the font. Their callers wait too and show an error message, as the other downloads already do. Portal messages use existing texts.

### 6. Parent's name in the Leihvertrag
The template has a second pair of name fields on the last page, just above "Unterschrift Schulleitung". The program leaves this pair out and writes "(Ayşe Yıldız)" next to "Unterschrift Schüler/in und Erziehungsberechtigte". Very long names are printed smaller so that they stay on the page. Without a parent's name nothing is printed.
The position belongs to the layout of a version, so it is stored in `versions.js` next to the signature position, and `check-contract.js` checks that it is there.
- *Not by changing the PDF:* published versions are protected, and rightly so.

## Risks / Trade-offs

- Already signed contracts downloaded again also show the new font and the new place of the name. → Wanted: the data and the contract text are the same, only the presentation is corrected.
- First PDF of a visit loads about 1.6 MB (less when compressed). → Only once, only for downloads.
- Subset fonts can lose letters in some viewers. → The test reads every PDF back and looks at a picture of it; Marçal opens one in Preview.

## Rollout

Only files on the website. To go back: revert the commit.
