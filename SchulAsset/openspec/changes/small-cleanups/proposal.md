## Why

Several leftovers were noted during the last changes. None breaks anything, but one is a weakness: iPad passwords such as `Blau-Hund-42` have only 36,000 combinations, come from a simple random generator, and the user name (serial number) is printed on the iPad.

## What Changes

- **iPad passwords:** new passwords come from a secure random generator with at least 40 million combinations, for example `Blau-Hund-4827`. They stay easy to read and type. Cards already printed stay valid.
- **Database:**
  - the two old functions `handle_ipad_auth_user` and `handle_uebergabe_accepted` get a fixed search path and can no longer be called by everybody
  - rights nobody needs are withdrawn: `MAINTAIN` from `anon` and `authenticated`; `TRUNCATE`, `REFERENCES`, `TRIGGER`, `MAINTAIN` from `service_role`; the doubled right on `ipads.status`
  - the unused column `ipads.portal_password_hash` is removed, only if it is empty
  - of the two rules against duplicate serial numbers, the stricter one stays (ignores upper and lower case)
- **E-mail "Passwort vergessen?":** German text instead of Supabase's English standard text, kept as a file for new installations.
- **Notes:** outdated lines in `TODO.md` are removed.

Nothing changes in how the app is used.

Not part of this change: other open points that need a decision or another person (legal texts, second admin, test data, paid plan), the fixed "Stadt Marl" on the damage report form.

## Capabilities

### New Capabilities
- `password-email`: language and content of the e-mail

### Modified Capabilities
- `ipad-portal-accounts`: strength of the generated passwords
- `database-schema`: only needed rights, fixed search path

## Impact

- **Files:** `supabase/functions/create-ipad-account/index.ts`, `supabase/changes/2026-12-27-7-small-cleanups.sql`, `supabase/schema.sql`, `supabase/check-schema.sql`, `supabase/db-changes.md`, new `supabase/email-reset-password.html`, `SETUP.md` and `SETUP_EN.md` with their PDF files, `CLAUDE.md`
- **By hand (Marçal), three times copy and paste at the end:** one SQL script, one function, one e-mail text
- **Website files:** none
