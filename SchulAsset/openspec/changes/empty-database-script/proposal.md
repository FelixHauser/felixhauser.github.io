## Why

Before the test days with the colleagues, and again before go-live, all pupils, Lehrkräfte, iPads and test logins must go. The app deletes only old records one group at a time, and by hand it is easy to delete an admin or to forget a table. The free plan has no backup, so a mistake cannot be undone.

The test of deleting old iPads (N7, N8) also needs an iPad with an old date, which the website does not allow on purpose.

## What Changes

Two new tasks in `supabase/operator-tasks.sql`, commented out like the others, run by hand in the SQL Editor:

- **TASK 3, empty a school**, in two parts
  - Part 1 only reads: how many pupils, Lehrkräfte, iPads, documents and logins there are, all admins by e-mail, all versions of the Leihvertrag.
  - Part 2 deletes. The numbers from part 1, the admins to keep and the contract versions to delete are typed in. If anything does not match, nothing is deleted.
- **TASK 4, set back the date of a decommissioned test iPad**: only serial numbers that start with `ZZ`.

| | Deleted | Kept |
|---|---|---|
| People and iPads | all pupils, Lehrkräfte, iPads | – |
| Documents | all contracts, protocols, reports, history | – |
| Logins | all families and Lehrkräfte, every admin not named | the admins named, with password and authenticator app |
| Leihvertrag | only the versions named, for example `TEST_1` | all others |
| School | – | name, address, logo, legal texts, retention time |

## Capabilities

### New Capabilities

- `operator-tasks`: emptying a school and setting back the date of a test iPad by hand

### Modified Capabilities

None.

## Impact

`supabase/operator-tasks.sql`, one line in `CLAUDE.md`, steps A1, O3, N7 and N8 of the test plan. No change of the structure of the database, the website or the Edge Functions.
