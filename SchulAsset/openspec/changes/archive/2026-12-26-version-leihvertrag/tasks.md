## 1. Database (Marçal, first)

- [x] 1.1 Write the SQL (three empty columns on `terms_acceptance`) with check and rollback into `supabase/db-changes.md`
- [x] 1.2 Run the SQL in Supabase

## 2. Contract files

- [x] 2.1 Create `leihvertrag/2.1_2025/` with the official PDF and the text taken from it word for word
- [x] 2.2 Create `leihvertrag/versions.js`
- [x] 2.3 Compare text and PDF automatically, word by word
- [x] 2.4 Marçal reads the text on the screen against the PDF once — done differently: word-by-word comparison by script (1,526 words, identical); Marçal confirmed that the PDF is the valid contract
- [x] 2.5 Create `check-contract.js` and `checksums.json`; call the check in `bump-version.sh`

## 3. Portal

- [x] 3.1 `contract-text.js`: display with escaping and placeholders
- [x] 3.2 Replace the placeholder text in the dialog; version id, link to the PDF, message if loading fails (DE/EN/TR)
- [x] 3.4 Instruction above the signature field: pupil and parent both sign (DE/EN/TR)
- [x] 3.3 `acceptTerms()`: store the shown version and the pupil's name and address; version in the history entry

## 4. Downloads and display

- [x] 4.1 `generateLeihvertrag()`: PDF of the signed version, stored names, messages for unknown version and missing name
- [x] 4.2 Adapt the downloads in `portal.js` and `views/ipad-detail.js` (documents and history)
- [x] 4.6 Signatures on the signature line of the PDF, position per version, not distorted
- [x] 4.3 `lookup.js`: template link from the version list
- [x] 4.4 Verwaltung, section "Schule": current version, date, link
- [x] 4.5 Remove the old PDF from `document_templates/`

## 5. Checks (Claude)

- [x] 5.1 Node tests: display (escaping, lists, placeholders) and `check-contract.js` (changed, missing, new version, missing field)
- [x] 5.2 Test in Firefox with a simulated database: read and sign, loading fails, second version becomes current, download old and new version, iPad passed on, old "1.0" rows; read the text of the generated PDFs
- [x] 5.3 Look at the dialog in phone and desktop width
- [x] 5.4 `node check-translations.js`, `node export-translations.js`

## 6. Documentation and release

- [x] 6.1 Short guide "How to publish a new contract version" in `statusquo.md`; update `TODO.md`
- [x] 6.2 Run `./bump-version.sh`
- [x] 6.3 Commit and push only after Marçal's OK
- [x] 6.4 Sign one contract on the live site with a test pupil
