## 1. Page

- [x] 1.1 Create `password.html` (school logo, form with three fields, show/hide button, `autocomplete` values for password managers) in the look of the login page
- [x] 1.2 Create `password.js`: session and role check, rules, check of the current password, save and clear the mark, end other sessions, German error texts
- [x] 1.3 Forced mode: explanation text, "Abmelden" instead of "Abbrechen"
- [x] 1.4 Add the page to `bump-version.sh`

## 2. Links and routing

- [x] 2.1 Link in the admin sidebar and in the header of the lookup page (also on a phone)
- [x] 2.2 `auth.js`: choose the target page from role and mark; the recovery step clears the mark
- [x] 2.3 `admin.js` and `lookup.js`: with the mark set, go to `password.html`
- [x] 2.4 Minimum of 10 characters in the recovery step, message in DE/EN/TR
- [x] 2.5 Reset link: take the session from the link, message for an expired link in DE/EN/TR

## 3. Edge Functions and dialog

- [x] 3.1 `create-staff-account`: set the mark when creating a login
- [x] 3.2 `manage-staff-account`: set the mark with `reset_password`
- [x] 3.3 Credentials dialog: sentence about the forced change

## 4. Automated checks (Claude)

- [x] 4.1 Run `node check-translations.js`, then `node export-translations.js`
- [x] 4.2 Test in Firefox with a simulated database: change as teacher and admin, wrong current password, too short, different entries, same password, no connection, cancel, not signed in, portal login
- [x] 4.3 Test the forced change: first sign-in, opening `admin.html` / `lookup.html` directly, next sign-in, existing login, reset link
- [x] 4.4 Look at the page in desktop and phone width

## 5. On the real project (Marçal, one step at a time)

- [x] 5.1 Redeploy `create-staff-account` in Supabase Studio
- [x] 5.2 Redeploy `manage-staff-account` in Supabase Studio
- [x] 5.3 Create one test Lehrkraft with a login, sign in with the generated password and choose an own one
- [x] 5.4 Request a reset link with a real e-mail address and set a password with it

## 6. Documentation and release

- [x] 6.1 Update `statusquo.md`, `TODO.md` and `supabase/db-changes.md` (deploy note)
- [x] 6.2 Run `./bump-version.sh`
- [x] 6.3 Commit and push only after Marçal's OK
