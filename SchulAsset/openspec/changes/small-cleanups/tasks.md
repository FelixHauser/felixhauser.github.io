## 1. Write

- [x] 1.1 New password generator in `create-ipad-account`
- [x] 1.2 `supabase/changes/2026-12-27-7-small-cleanups.sql` with checks before and rollback; same change in `schema.sql`; `make-check.mjs`
- [x] 1.3 `supabase/email-reset-password.html`

## 2. Test on this computer

- [x] 2.1 Passwords: format, distribution, no repeated ones in a large sample; function tests
- [x] 2.2 SQL on a copy of the live structure: result equals `schema.sql`, 0 differences; stops with a filled column or doubled serial numbers; rollback
- [x] 2.3 All page, sign-in and portal suites on the cleaned database; duplicate serial number by hand and by CSV
- [x] 2.4 E-mail text displayed on computer and phone width

## 3. Live (Marçal, one step at a time)

- [x] 3.1 SQL script with check: every line OK
- [x] 3.2 Deploy `create-ipad-account`; new password for the test iPad, sign-in with it
- [x] 3.3 E-mail text; one test e-mail

## 4. Finish

- [x] 4.1 `db-changes.md`, `SETUP.md`, `SETUP_EN.md`, both PDF files, `CLAUDE.md`, `TODO.md`, `statusquo.md`
- [x] 4.2 Commit and push only after Marçal's OK
