## 1. Pages

- [x] 1.1 `account-pages.js`: which page comes next (code → own password → set up → normal page)
- [x] 1.2 `second-step.html` / `second-step.js`: set up, enter, replace; messages; add the page to `bump-version.sh`
- [x] 1.3 `auth.js`, `admin.js`, `lookup.js`, `password.js`: use it, also when a page is opened directly
- [x] 1.4 Code field on "Passwort ändern" and after a reset link (DE/EN/TR)
- [x] 1.5 Admin area: link to replace the app

## 2. Database and Edge Functions

- [x] 2.1 `supabase/admin-second-step.sql`: `my_school()` requires the second step for admins; check; rollback. Same function in `schools.sql`
- [x] 2.2 The three functions ask `my_school()` with the caller's token
- [x] 2.3 `manage-staff-account`: state in the list, action `reset_second_step`
- [x] 2.4 Page "Admins": state and "Zweiten Schritt zurücksetzen"

## 3. Local tests

- [x] 3.1 Rules: admin with password only reaches nothing in any table or function; with code everything as before; Lehrkraft and family unchanged; one and two schools
- [x] 3.2 Functions: refused without code; reset only for other admins of the own school
- [x] 3.3 Pages in the browser with a simulated sign-in: all orders, wrong code, interrupted set-up, replacement, password change, reset link in three languages, phone size
- [x] 3.4 All earlier tests again; `check-translations.js`

## 4. Going live (one step at a time with Marçal)

- [x] 4.1 Commit and push the pages only after Marçal's OK
- [x] 4.2 Marçal sets up the second step with the real login and signs in with a code
- [x] 4.3 Test with a made-up admin on the live site: set up, sign in, replace, change password; way back through Supabase
- [x] 4.4 Marçal runs the SQL; check shows only OK
- [x] 4.5 Marçal deploys the three functions
- [x] 4.6 Test on the live site: password only reaches nothing; with code everything works; reset by another admin; Lehrkraft and family as before; remove the made-up admins

## 5. Finish

- [x] 5.1 Update `db-changes.md` (including the way back for the operator), `CLAUDE.md`, `statusquo.md`, `TODO.md`
- [x] 5.2 Commit and push only after Marçal's OK
