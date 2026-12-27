## Why

Supabase ends its old keys `anon` and `service_role` in "early 2027" (documentation, read 2026-12-27; no exact date). The website already uses the new publishable key, but the three Edge Functions still use the old ones. Without them, admins could no longer create, lock, delete or reset logins.

## What Changes

- `create-ipad-account`, `create-staff-account` and `manage-staff-account` read the new keys, which Supabase provides to every function: `SUPABASE_PUBLISHABLE_KEYS` and `SUPABASE_SECRET_KEYS`.
- If a key is missing, the function answers with a clear message instead of a general error.
- After testing, the old keys are switched off in the live project. This can be undone at any time.

Nothing changes for users. No key has to be copied or stored by hand.

Not part of this change: e-mail sending (own SMTP server), other changes in the functions, JWT signing keys.

## Capabilities

### New Capabilities
- `edge-function-keys`: which keys the Edge Functions use

### Modified Capabilities

None.

## Impact

- **Files:** the three `supabase/functions/*/index.ts`, comments in `supabase-config.js`, `supabase/db-changes.md`, `CLAUDE.md`
- **By hand (Marçal):** deploy the three functions in the live project; switch off the old keys
- **Database:** none
