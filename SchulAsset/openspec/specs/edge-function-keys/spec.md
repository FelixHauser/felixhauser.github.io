# edge-function-keys Specification

## Purpose
The Edge Functions work with the current Supabase keys only, and changing keys never changes who may call them.
## Requirements
### Requirement: Edge Functions use the current keys
Every Edge Function SHALL read its keys from `SUPABASE_PUBLISHABLE_KEYS` and `SUPABASE_SECRET_KEYS` and SHALL NOT use the old `anon` or `service_role` key. No key SHALL be written in the code.

#### Scenario: Old keys switched off
- **WHEN** the old keys are switched off in the project
- **THEN** an admin can still create an iPad login and a staff login, and list, lock, unlock, reset and delete staff logins

#### Scenario: Key missing
- **WHEN** a project has no key named `default`
- **THEN** the function answers with a message naming the missing variable, never the value of a key

### Requirement: Checks of the caller stay the same
The change of keys SHALL NOT change who may call a function.

#### Scenario: Not allowed
- **WHEN** a Lehrkraft, a family, an admin without the second step, or somebody without a login calls a function
- **THEN** the call is refused as before

