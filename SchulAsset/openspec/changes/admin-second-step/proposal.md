## Why

An admin's password opens the data of the whole school: names and addresses of all pupils, all logins, all changes. If it is reused, written down or typed into a fake page, somebody else gets all of this from anywhere, and nobody might notice. This should be closed before real pupil data goes in.

## What Changes

- **Admins sign in in two steps:** e-mail and password as before, then a 6-digit code from an authenticator app of their choice (Microsoft Authenticator, Google Authenticator, Apple Passwords and others).
- **Set up once:** at the next sign-in an admin scans a QR code and confirms it with the first code. Until then the admin area does not open.
- **The database requires the code, not only the page.** With the password alone an admin's login reaches no data, even with hand-written requests. The Edge Functions check the same.
- **New phone:** an admin who still has the old one sets up the new one alone.
- **Lost phone:** another admin of the school resets the second step on the page "Admins". If there is only one admin, the operator does it in Supabase.
- **Changing or resetting the password** asks an admin for the code, too. Supabase requires this.
- Families and Lehrkräfte sign in as before.

Not part of this change: a second step for Lehrkräfte, codes by text message (paid), "remember this device", printed emergency codes.

## Capabilities

### New Capabilities
- `admin-second-step`: setting up, asking for, enforcing and replacing the second sign-in step of admins

### Modified Capabilities
- `change-own-password`: an admin needs the code to save a new password
- `login-management`: admins see whether the second step is set up and can reset it for another admin of the school

## Impact

- **New:** page `second-step.html` with `second-step.js`; SQL file `supabase/admin-second-step.sql` (one function changed, check, rollback)
- **Changed pages:** `account-pages.js`, `auth.js`, `login.html`, `password.html`, `password.js`, `admin.js`, `lookup.js`, `views/admins.js`, `views/login-actions.js`, `translations.js` (code field when resetting the password, DE/EN/TR), `bump-version.sh` (new page)
- **Edge Functions:** `create-ipad-account`, `create-staff-account`, `manage-staff-account`, deployed again by hand
- **Supabase:** codes from an authenticator app are included in the free plan and switched on by default. No setting, no new library
- **People:** every admin has to set it up at the next sign-in and needs an app on a phone or computer
