## 1. SQL script

- [x] 1.1 `supabase/portal-access.sql`, PART 1: `portal_ipad_id()`, new policies for families, withdrawn rights, in one transaction
- [x] 1.2 PART 1: triggers for protocols, Leihvertrag, reports, iPad status and history
- [x] 1.3 PART 2: read-only check; PART 3: rollback to the rules of 2026-12-27

## 2. Checks (Claude, local)

- [x] 2.1 Local database with the real tables, rules and existing triggers; confirm the gaps before the script
- [x] 2.2 All scenarios of the spec after the script, as family, admin, Lehrkraft and Edge Function
- [x] 2.3 Exactly the requests of the portal: sign, report, loss, repeated attempts; times of document and history are equal
- [x] 2.4 Script twice in a row, rollback, script again

## 3. Real database

- [x] 3.1 Marçal runs the whole file in Supabase (PART 1 and 2; the rollback is commented out)
- [x] 3.2 Marçal sends the result of the check (four lines "OK")
- [x] 3.3 Live test with the test iPad and a second assignment: full path in the portal, forbidden requests, admin pages, downloads from the history

## 4. Documentation and release

- [x] 4.1 Update `supabase/db-changes.md`, `statusquo.md` (access rules table) and `TODO.md`
- [x] 4.2 Commit and push only after Marçal's OK
