## Context

- After the password, Supabase gives out a session of level `aal1`; after the code it becomes `aal2`. The level is part of the signed token, so nobody can fake it.
- Since `separate-schools`, every table has the rule `own_school`, which asks `my_school()`. The two lookup functions ask it, too. `user_roles` lets everybody read only the own row.
- The Edge Functions check the role with the caller's token and then bypass the access rules.
- `password.js` checks the current password by signing in again; the reset link opens a session by hand (`auth.js`). Both give `aal1`, and Supabase refuses to save a password at `aal1` once a second step is set up.
- Checked: Supabase's documentation (free, on by default, rule with `aal2` recommended) and the library in use (2.119.0: `mfa.enroll`, `challengeAndVerify`, `unenroll`, `admin.mfa.listFactors`, `admin.mfa.deleteFactor`).

## Goals / Non-Goals

**Goals:**
- An admin's password alone opens nothing.
- Nobody can lock themselves out without a way back.
- Families and Lehrkräfte notice nothing.

**Non-Goals:**
- Lehrkräfte: they look up one iPad at a time. Can be added later in the same place.
- Protection of a computer on which an admin is still signed in, or against a fake page that passes on the code at once.
- Trusted devices and printed emergency codes.

## Decisions

### 1. Enforced in one place: `my_school()`
For the role `admin`, the function returns the school only if the token has the level `aal2`, otherwise nothing. All ten tables with `own_school`, the list of schools and both lookup functions are closed at once, and future tables are, too.

The own row in `user_roles` stays readable: the page needs the role to know that it has to ask for the code.

*Alternative:* a separate rule per table. Rejected: ten more rules, and the lookup functions would need their own check.

### 2. Required for every admin, not only for those who set it up
If it were optional, the most careless password would stay the weak point. An admin without a second step can sign in, but only reaches the page to set it up.

### 3. One German page for setting up, entering and replacing
`second-step.html`, like `password.html`:
- **Set up:** short instruction, QR code (made by Supabase, no library), the key as text for typing, field for the first code. Names of two or three apps as examples only.
- **Enter:** one field, accepts pasted codes, `autocomplete="one-time-code"`.
- **Replace:** reachable from the admin area, only with a full session. The new app is confirmed first, then the old one is removed.

Hint when setting up: the same QR code can be scanned with a second device as a reserve.

### 4. Order after the password
1. Second step set up → code.
2. Generated password → choose an own one.
3. Admin without second step → set it up.
4. The normal page.

The code comes first, because a new password cannot be saved without it. `account-pages.js` decides this for all pages; `admin.html` and `lookup.html` check it when opened directly.

### 5. Password pages
`password.html` and the reset form on `login.html` show a code field if the login has a second step. Order: current password or link → code → save. The texts on the login page exist in DE/EN/TR.

### 6. Lost phone
- `manage-staff-account` gets the action `reset_second_step`: only for admins of the caller's school, not for the own login. The other admin sets up a new app at the next sign-in, with the password as before.
- The page "Admins" shows "eingerichtet" or "fehlt" for each admin.
- Only one admin: the operator removes the entry in Supabase. The steps are written down in `db-changes.md` and tested before enforcement is switched on.
- If the phone was stolen together with an open session, the dialog advises to lock the login or set a new password as well.

### 7. Edge Functions
All three ask `my_school()` with the caller's token. No answer means 403. The school then comes from the same place as for the tables.

### 8. Order of going live
1. Pages. Admins are asked to set it up; the database does not require it yet.
2. Marçal sets it up with the real login and signs in once with the code.
3. SQL: from now on the database requires it.
4. Edge Functions.

If something fails in step 1 or 2, the data is still reachable. The SQL has a rollback that restores the previous `my_school()`.

## Risks / Trade-offs

- **Locked out** → reserve device, second admin, operator in Supabase. Recommendation: at least two admins per school.
- **Somebody with a stolen password sets up the second step first** → possible only until the real admin has done it. Set it up soon after the pages are online; the page "Admins" shows who is missing.
- **Another admin resets the second step** → an admin session can already do everything in the school. Accepted.
- **Reset does not end open sessions at once** → they lose their access at the next renewal, after an hour at most (seen on the live server); the dialog says what to do in case of theft.
- **Wrong time on the phone** → the code is refused; the message mentions the time setting.
- **Automatic tests need a code** → they use their own test admin and calculate the code; Marçal's code is never read.
