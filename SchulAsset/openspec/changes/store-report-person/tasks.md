## 1. Database (first)

- [x] 1.1 Write the SQL (five empty columns each on `schadenmeldung` and `verlustmeldung`) with check and rollback into `supabase/db-changes.md`
- [x] 1.2 Marçal runs the SQL in Supabase

## 2. PDF data

- [x] 2.1 `doc-generator.js`: `reportPdfData()` turns a stored report into PDF data, with "(nicht gespeichert)" if no person is stored

## 3. Saving reports

- [x] 3.1 `portal.js`: `submitSchaden()` and `submitVerlust()` store pupil and guardian; the download after filing uses the same data
- [x] 3.2 `views/ipad-detail.js`: helper that collects the person (pupil or Lehrkraft) and the guardian from the valid Leihvertrag, and reports a failed query
- [x] 3.3 `views/ipad-detail.js`: `submitAdminSchaden()` and `submitAdminVerlust()` use the helper; nothing is saved if it fails

## 4. Downloads

- [x] 4.1 `views/ipad-detail.js`: `downloadHistoryDoc()` uses the stored data for both reports; remove the query for the latest Leihvertrag
- [x] 4.2 `views/meldungen.js`: `downloadMeldung()` uses the stored data; remove the query for the latest Leihvertrag and the current pupil from the two report queries

## 5. Checks (Claude)

- [x] 5.1 Test in Firefox with a simulated database, reading the text of the PDFs: report by family and by admin, iPad passed on, iPad returned, Lehrkraft, new family not signed, old report, failed query, same PDF in both places
- [x] 5.2 Check that the teacher lookup, the pending list and the Leihvertrag download from the history still work

## 6. Documentation and release

- [x] 6.1 Update `statusquo.md` and `TODO.md` (tick this item; note the new columns under "export + delete")
- [x] 6.2 Run `./bump-version.sh`
- [x] 6.3 Commit and push only after Marçal's OK
- [ ] 6.4 Test on the live site: file a report for a test pupil, pass the iPad on, download the report
