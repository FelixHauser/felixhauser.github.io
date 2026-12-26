## 1. Font

- [x] 1.1 Add `fonts/` with Liberation Sans regular and bold (2.1.5) and the licence
- [x] 1.2 Helper in `doc-generator.js`: load font and fontkit at the first PDF, keep them, try again after a failure
- [x] 1.3 Helper that joins split letters before text goes into a PDF

## 2. Documents

- [x] 2.1 Leihvertrag and Schadenmeldung with the new font
- [x] 2.2 Verlustmeldung, Übergabe- and Rückgabeprotokoll with the new font (asynchronous)
- [x] 2.3 Callers in `portal.js`, `views/ipad-detail.js`, `views/meldungen.js` wait and show a message on failure

## 3. Parent's name in the Leihvertrag

- [x] 3.1 Position per version in `leihvertrag/versions.js`, how-to at the top of the file extended
- [x] 3.2 Leave out the name fields above "Unterschrift Schulleitung", write the name at the family's line, smaller if too long
- [x] 3.3 `check-contract.js` checks the position

## 4. Tests (Claude, in Firefox with a simulated database)

- [x] 4.1 All five documents, as family and as admin, with Turkish, Polish, Vietnamese and Cyrillic names, split letters, emoji and line breaks; read the PDFs back and look at them
- [x] 4.2 Parent's name: present, missing, very long
- [x] 4.3 Font not reachable: message, no file, second attempt works; no font loaded without a download
- [x] 4.4 Earlier tests (contract, follow-up steps) again

## 5. Finish

- [x] 5.1 Update `statusquo.md` and `TODO.md`, run `./bump-version.sh`
- [x] 5.2 Commit and push only after Marçal's OK
- [ ] 5.3 On the live site: download one document for a test pupil with a Turkish name; Marçal opens it once in Preview
