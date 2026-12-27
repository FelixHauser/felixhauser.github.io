## 1. Database

- [x] 1.1 `supabase/contract-versions.sql`, step 1: table, access rules, trigger, check, rollback
- [x] 1.2 Step 2: `guard_portal_terms()` accepts only a valid version, with check and rollback; `supabase/portal-access.sql` updated to match
- [x] 1.3 Tests in a local copy of the database: admin, Lehrkraft, family, without login; publish, change, delete

## 2. Loading contracts from the database

- [x] 2.1 `contracts.js`: current version, version by name, PDF
- [x] 2.2 `doc-generator.js`: PDF from the database, positions from the version, "make" and "download" separated
- [x] 2.3 Portal: text, link to the blank PDF, signing, download
- [x] 2.4 Admin area and lookup page: signed contracts, blank PDF

## 3. Page "Leihvertrag"

- [x] 3.1 `views/contract.js`: page, link in Verwaltung → Schule, list of versions with downloads
- [x] 3.2 Instructions: steps, list of the form fields, signs and placeholders of the text
- [x] 3.3 Draft: version name, text, warnings, save, discard, message when somebody else saved
- [x] 3.4 PDF: choose, check, field list, positions
- [x] 3.5 Preview of text and PDF with sample data
- [x] 3.6 Publish with confirmation
- [x] 3.7 Systemprüfung: published contract can be loaded

## 4. Checks (Claude)

- [x] 4.1 Tests in Firefox against the local database: all scenarios of the specs, incl. wrong PDFs, failures and two admins
- [x] 4.2 The PDF of 2.1_2025 from the database looks the same as the one from the folder (images compared)
- [x] 4.3 Earlier tests again: signing, reports, return, access rules
- [x] 4.4 Screenshots of the page on a computer and a phone

## 5. Move to the database

- [x] 5.1 Marçal runs SQL step 1
- [x] 5.2 Publish 2.1_2025 on the local page; compare with the fingerprints
- [x] 5.3 Marçal runs SQL step 2
- [x] 5.4 Commit and push the pages only after Marçal's OK
- [x] 5.5 Test on the live site: assign, sign, download as family and admin, lookup page
- [x] 5.6 Marçal opens the contract PDF in the portal (done on an iPhone; iPads show PDFs in practically the same way)
- [x] 5.7 The PDF link becomes a visible button above the contract text (Marçal had to look for the link)

## 6. Clean up

- [x] 6.1 Remove `leihvertrag/`, `check-contract.js` and the call in `bump-version.sh`
- [x] 6.2 Update `supabase/db-changes.md`, `statusquo.md`, `TODO.md`
- [x] 6.3 Commit and push only after Marçal's OK
