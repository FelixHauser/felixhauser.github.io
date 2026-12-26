## Why

Teachers and admins receive a generated password that an admin has seen and passed on, and they cannot change it themselves while signed in. The only way today is "Passwort vergessen?", which depends on an e-mail arriving. Everyone should have a password that only they know.

## What Changes

- **New page "Passwort ändern"** (`password.html`) for signed-in teachers and admins: current password, new password, repeat. German only, like the admin area and the lookup page.
- **Links to it:** in the admin sidebar next to "Abmelden", and in the header of the lookup page.
- **Forced change at the first sign-in:** whoever signs in with a generated password lands on this page first and can only change the password or sign out. This applies to new logins and to "Neues Passwort setzen". Existing logins are not affected.
- **Minimum length 10 characters** for passwords people choose themselves, on the new page and in the "Passwort vergessen?" step (today 6). Existing passwords keep working.
- After a change, sessions on other devices are ended.
- **Fix: "Passwort vergessen?"** The link from the e-mail opened the form, but saving always failed ("Auth session missing"), because the app never read the sign-in from the link. It works now, and an expired link shows a clear message in DE/EN/TR.
- The credentials dialog tells the admin that the person must choose their own password at the first sign-in.

Not included: iPad portal logins (their password is printed on the QR card), changing the e-mail address, sign-in with a second factor.

## Capabilities

### New Capabilities
- `change-own-password`: the page, its rules, and the forced change after signing in with a generated password.

### Modified Capabilities
- `staff-accounts`: new logins are marked "must change password".
- `login-management`: a password set by an admin marks the login in the same way.
- `staff-account-ui`: the credentials dialog mentions the forced change.

## Impact

- **New files:** `password.html`, `password.js`
- **Changed code:** `auth.js`, `admin.js`, `admin.html`, `lookup.js`, `lookup.html`, `lookup.css` / `admin.css` (link styles), the credentials dialog, `translations.js` (length message in DE/EN/TR), `bump-version.sh` (new page in its list)
- **Edge Functions:** `create-staff-account` and `manage-staff-account`, one small change each. Both must be redeployed by hand in Supabase Studio
- **No** SQL, table or RLS change
- **Docs:** `statusquo.md`, `TODO.md`, `supabase/db-changes.md` (deploy note)
