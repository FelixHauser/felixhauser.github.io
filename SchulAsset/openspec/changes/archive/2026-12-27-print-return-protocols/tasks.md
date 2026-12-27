## 1. PDF

- [x] 1.1 `doc-generator.js`: separate drawing from saving; one PDF from several protocols

## 2. Page

- [x] 2.1 `views/leaver-return.js`: "Protokolle drucken" with day and list of the day's protocols
- [x] 2.2 Check boxes, download, hint, messages
- [x] 2.3 `admin.css`: layout for Mac, iPad and phone

## 3. Checks (Claude)

- [x] 3.1 Tests in Firefox with a simulated database: all scenarios, 30 protocols, day limits, failed loading; page text compared with the single download
- [x] 3.2 Earlier tests again (return page, reports); screenshots

## 4. Documentation and release

- [x] 4.1 Update `statusquo.md` and `TODO.md`
- [x] 4.2 Run `./bump-version.sh`
- [x] 4.3 Commit and push only after Marçal's OK
- [x] 4.4 Marçal checks the PDF with the test returns of 2026-12-27 — done on the local server with the real database; the print on paper is noted in `TODO.md`
