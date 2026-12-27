## Why

Name, Schulträger, logo and legal texts of the school are written in files. Changing them needs a code editor and a push, and with several schools in one database everybody would see the Martin-Luther-King-Schule. Each school should set these things itself in the app.

## What Changes

- **Each school has its own identity in the database** (table `schools`): short name, long name, address, Schulträger, logo, privacy text (Datenschutzerklärung) and Impressum.
- **New page "Schule" in the Verwaltung:** an admin edits all of this, uploads the logo and sees a preview of the texts.
- **After signing in** the family portal, the admin area, the lookup page, the printed access card and the generated PDFs show the own school. Two places still name the MLKS in documents (the heading of generated documents and the damage report form); that is corrected.
- **The school's name is saved with each signed Leihvertrag,** like the pupil's name, so a signed contract stays the same if the school is renamed.
- **The landing page logo stays a file,** `schulasset_logo.png` (now `school_logo.png`), one per website. It is shown on the sign-in page, "Zwei-Schritt-Anmeldung" and "Passwort ändern", and wherever a school has no logo of its own.
- **Legal texts before signing in:** with one school its texts are shown. With several schools the general text of the website is shown, which stays in the two files. From the portal, always the texts of the own school.
- **`school-config.js` is removed.**

**For the MLKS** nothing changes at first: name and Schulträger are copied by the SQL file, the logo is uploaded once. The legal texts stay placeholders until the school supplies them.

Not part of this change: several languages for the legal texts, earlier versions of them, colours per school, a list of schools on the landing page.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `school-config`: the identity comes from the database instead of a file and is edited in the app
- `legal-pages`: show the text of the school, with the file as the general text
- `school-separation`: an admin may change the identity of the own school, nothing else in the list of schools
- `admin-panel`: the section "Schule" leads to the new page

## Impact

- **Database:** SQL file `supabase/school-identity.sql` (columns, limits, access rules, one function readable without signing in, check, rollback); `schools.sql` adjusted. Run by hand
- **Pages:** new `school.js` and `views/school.js`; new `supabase-config.js` (address and public key, so that the legal pages can use them, too) and `legal.js`; changed `login.html`, `password.html`, `second-step.html`, `portal.html/.js`, `lookup.html/.js`, `admin.html/.js`, `datenschutz.html`, `impressum.html`, `views/admin-panel.js`, `views/contract.js`, `doc-generator.js`, `bump-version.sh`; removed `school-config.js`
- **Edge Functions:** none
- **Replaces** the planned change `school-folders`
