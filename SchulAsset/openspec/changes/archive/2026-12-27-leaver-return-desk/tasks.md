## 1. Database (first)

- [x] 1.1 Write the SQL (four columns on `rueckgabeprotokoll`) with check and rollback into `supabase/db-changes.md`
- [x] 1.2 Marçal runs the SQL in Supabase

## 2. Page

- [x] 2.1 `admin.html`, `admin.js`: sidebar entry "Rückgabe Abgänger", page, `signature_pad` 4.1.7
- [x] 2.2 `views/leaver-return.js`, step 1: serial number and scanner, messages for iPads that cannot be returned here
- [x] 2.3 Step 2: condition, defects, other accessories, Kürzel; use an existing protocol of this assignment
- [x] 2.4 Step 3: full-screen summary and signature
- [x] 2.5 `admin.css`: layout for iPad and phone

## 3. Accessories

- [x] 3.1 `doc-generator.js`: list of the parts; PDF with returned and missing parts, old protocols unchanged
- [x] 3.2 Checklist on the new page and in the normal dialog, with a question if a part is missing
- [x] 3.3 `portal.js`, `translations.js`: show returned and missing parts before signing (DE/EN/TR)
- [x] 3.4 `views/meldungen.js`: tab "Fehlendes Zubehör" with "Nachgereicht" and CSV

## 4. Completing the return

- [x] 4.1 Save the protocol (safe to repeat), end the assignment only if it is unchanged
- [x] 4.2 Follow-up steps: Leihvertrag, portal access, pupil not active, history; messages for failed steps
- [x] 4.3 Pupil with a second iPad; confirmation and next iPad

## 5. History

- [x] 5.1 `views/ipad-detail.js`: download of signed Rückgabeprotokolle at their history entries

## 6. Checks (Claude)

- [x] 6.1 Tests in Firefox with a simulated database: all scenarios of the three specs, incl. failures and repeated attempts
- [x] 6.2 Screenshots in iPad and phone size
- [x] 6.3 Earlier tests again: damage and loss reports, normal return

## 7. Documentation and release

- [x] 7.1 Update `statusquo.md` and `TODO.md`
- [x] 7.2 Run `./bump-version.sh`
- [x] 7.3 Commit and push only after Marçal's OK
- [x] 7.4 Test on the live site with a test pupil (real database and access rules)
- [x] 7.5 Marçal tries it on a school iPad: scanner, signature with the finger, time needed
