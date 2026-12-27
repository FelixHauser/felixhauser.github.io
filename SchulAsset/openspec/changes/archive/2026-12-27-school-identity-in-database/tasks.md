## 1. Database

- [x] 1.1 `supabase/school-identity.sql`: columns and limits, values of the MLKS, column rights and rule, triggers, name of the school with each signature, `school_legal_text`, check, rollback; adjust the checks in `schools.sql`
- [x] 1.2 Local tests of the rules: own school only, allowed columns only, admin with code only, Lehrkraft / family / no login, one and two schools, logo formats and sizes, rollback

## 2. Pages

- [x] 2.1 Rename the logo file to `schulasset_logo.png`; sign-in card pages use only the file
- [x] 2.2 `school.js`: read the own school once, fill in logo and names; portal, lookup, admin area, access card; remove `school-config.js`
- [x] 2.3 Documents: names from the database, also in the heading of generated documents and in the damage report form, error instead of a missing name
- [x] 2.4 `views/school.js`: page "Schule" with fields, logo upload, texts with preview and download; section in the Verwaltung; logo check in the Systemprüfung
- [x] 2.5 Legal pages: text of the school, general text as fallback; portal links with the number

## 3. Local tests

- [x] 3.1 In the browser: edit and see it everywhere, two schools with different logos, no logo, no connection, markup in names and texts, phone size, DE/EN/TR links
- [x] 3.2 All PDFs name the right school; all earlier tests; `check-translations.js`

## 4. Going live (one step at a time with Marçal)

- [x] 4.1 Marçal runs the SQL; check shows only OK
- [x] 4.2 Commit and push the pages only after Marçal's OK
- [x] 4.3 Marçal uploads the logo and checks the page "Schule"
- [x] 4.4 Test on the live site with a made-up second school, removed afterwards

## 5. Finish

- [x] 5.0 Page "Schule" and panel say "Kein eigenes Logo" instead of showing the landing logo (Marçal took it for the saved one)
- [x] 5.1 Update `db-changes.md`, `CLAUDE.md`, `statusquo.md`, `TODO.md` (`school-folders` replaced)
- [x] 5.2 Commit and push only after Marçal's OK
