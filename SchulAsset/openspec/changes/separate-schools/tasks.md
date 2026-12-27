## 1. Know the real database

- [x] 1.1 Write a query that only reads the structure (tables, constraints, indexes, rules, triggers, functions, rights; no personal data)
- [x] 1.2 Marçal runs it; compare with the local test database and adjust the copy

## 2. Database

- [x] 2.1 `supabase/schools.sql`: table `schools`, column on all 11 tables, `my_school()`, rule `own_school`, triggers, uniqueness per school; stops without changes if the school number was not filled in or something unexpected is found
- [x] 2.2 Check part: every table separated, every function that bypasses the rules reviewed; rollback part
- [x] 2.3 Update `teacher-lookup.sql`, `contract-versions.sql` and the check of `portal-access.sql`, so that running them again keeps the separation

## 3. Edge Functions

- [x] 3.1 `create-ipad-account`: only iPads of the caller's school
- [x] 3.2 `create-staff-account`: school of the caller, Lehrkraft of the same school
- [x] 3.3 `manage-staff-account`: only logins of the caller's school, last active admin per school

## 4. Local tests

- [x] 4.1 One school: all earlier tests again with the unchanged pages (rules, contracts, portal, admin area, lookup, PDFs)
- [x] 4.2 One school: old Edge Functions still work after the SQL; first admin by hand
- [x] 4.3 Two schools: every role tries to read, add, change and delete in every table of the other school, in both directions
- [x] 4.4 Two schools: same Kürzel, same contract name, own drafts, same serial number refused, no assignment across schools
- [x] 4.5 The three functions with callers of both schools
- [x] 4.6 SQL twice, rollback, existing values unchanged, the older SQL files run again

## 5. Real database (one step at a time with Marçal)

- [x] 5.1 Marçal runs `schools.sql` (check shows only OK), then PART 1 of `teacher-lookup.sql`
- [x] 5.2 Marçal deploys the three functions
- [x] 5.3 Test the live site with one school: assign, password, sign, report, return, lookup, logins
- [x] 5.4 Add a made-up second school with its own admin, try to reach data in both directions, then remove it completely

## 6. Finish

- [x] 6.1 Update `db-changes.md` (including how to add a school), `CLAUDE.md` (tables), `statusquo.md`, `TODO.md`
- [x] 6.2 Commit on the branch and merge into `main` only after Marçal's OK
