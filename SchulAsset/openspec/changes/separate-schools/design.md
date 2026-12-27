## Context

- 11 tables: `ipads`, `pupils`, `staff`, `user_roles`, `ipad_history`, `terms_acceptance`, `contract_versions`, `uebergabeprotokoll`, `rueckgabeprotokoll`, `schadenmeldung`, `verlustmeldung`. None knows a school.
- The browser talks to the database directly. Admin rules ask only "is there a `user_roles` row with role admin?". Families are limited by `portal_ipad_id()` and the `guard_portal_…` triggers. Lehrkräfte use two `SECURITY DEFINER` functions.
- `SECURITY DEFINER` functions and the Edge Functions (service role) bypass the access rules.
- Published contract versions refuse every UPDATE; `ipad_history` is append only.
- Some objects were made by hand in Supabase and are only partly described in the repo (trigger `on_ipad_auth_user`, some constraints).

## Goals / Non-Goals

**Goals:**
- A login reaches only its own school, enforced by the database.
- Complete with one school: if the Stadt Marl declines, nothing has to be removed, changed or switched off.
- The published pages and the old Edge Functions keep working after the SQL.
- A second school later needs no change to tables or rules.

**Non-Goals:**
- Name, logo, login link and legal pages per school (`school-folders`).
- A role for all schools. Whoever operates the system uses the Supabase account; in the app that person is an admin of one school.
- Moving an iPad between schools. The data model allows it (see 5), but the steps are only worked out when needed.
- Pages or numbers for the Stadt Marl.

## Decisions

### 1. The school number is the key
`schools(school_number integer PRIMARY KEY, name text)`. The official number is already unique. The name only makes the table readable. A login can read only its own school; nobody can write through the API.

*Alternative:* an own id (uuid). Rejected: one more value without benefit.

### 2. The school comes from the login, never from the page
`my_school()` returns the `school_number` of the caller's `user_roles` row (`SECURITY DEFINER`, no parameter). A login without a row has no school and reaches nothing.

*Alternative:* put it into the login token. Rejected: more settings in Supabase, and a change would only count after the next sign-in.

### 3. One restrictive rule per table
Each table gets the policy `own_school` (`AS RESTRICTIVE … USING/WITH CHECK (school_number = (SELECT my_school()))`). Postgres combines it with AND, so all existing rules stay as they are and a mistake in one of them cannot open another school. `user_roles` keeps its rule "own row only".

*Alternative:* add the school to each existing rule. Rejected: about 35 rules, each a chance to forget it.

### 4. Existing rows get the number without being updated
`ALTER TABLE … ADD COLUMN school_number integer NOT NULL DEFAULT <number> REFERENCES schools`, then the default is dropped. No row trigger fires, so published contracts and the history stay untouched.

### 5. New rows are filled by a trigger
- Rows that belong to an iPad (history, signatures, protocols, reports): always the school of the iPad, whatever was sent.
- iPads, pupils, staff, contract versions: the school of the login if none was sent. A wrong one is refused by `own_school`.
- `user_roles`: a portal login gets the school of its iPad.
- Without a login (SQL Editor, old Edge Functions, trigger on new accounts): if there is **exactly one** school, that one. With several schools the number has to be given, otherwise the row is refused.

The last point is what keeps a single school free of any extra work, for example when the first admin is created by hand.

Documents keep the school in which they were made. If an iPad moves one day, the new school does not see the previous school's families.

### 6. No assignment across schools
A trigger on `ipads` refuses a pupil or Lehrkraft of another school; the same for the pupil in `rueckgabeprotokoll`. Foreign keys alone would accept it, because they ignore access rules.

### 7. What becomes unique per school
- `staff`: `(school_number, upper(kuerzel))`
- `contract_versions`: primary key `(school_number, id)`; name in lower case and "one draft" per school
- `ipads.serial_number` stays unique across all schools (user name of the families)

`guard_portal_terms()` needs no change: it reads the versions with the family's rights and therefore sees only its own school.

### 8. Functions that bypass the rules
- `lookup_ipad`, `lookup_ipad_details`: only iPads and documents of `my_school()`.
- `create-ipad-account`: asks `lookup_ipad` with the caller's own token whether the iPad exists in the caller's school. Otherwise it could set the password of another school's family.
- `create-staff-account`: new logins get the caller's school; a linked Lehrkraft must belong to it.
- `manage-staff-account`: lists and changes only logins of the caller's school; "last active admin" is counted there. Logins of another school are answered like unknown ones.

### 9. Order
`schools.sql` → `teacher-lookup.sql` (PART 1) → Edge Functions → tests → merge. The SQL works with the old functions (see 5), so there is no moment in which something is broken. A second school may only be added after the new functions are deployed.

### 10. Branch
The branch protects `main` and the live pages. It does not protect the database: there is only one. Before the SQL runs there, it is tested in a local database with the real rules. The file can be rolled back as long as there is one school.

## Risks / Trade-offs

- **A table or function is forgotten** → the check in `schools.sql` lists every table without the rule and every `SECURITY DEFINER` function that was not reviewed; the tests try all tables with all roles in both directions.
- **The real database differs from the local copy** → before the change, a reading query lists the real tables, constraints, rules, triggers and functions; the copy is adjusted first. Useful for `export-database-schema` too.
- **`on_ipad_auth_user` writes the `user_roles` row again at every sign-in of a family** (seen in the real database) → the trigger that fills in the school falls back to the existing row, so it can never block a sign-in of an existing login. Tested locally and on the live site.
- **Serial number already used at another school** → refused as "already exists", although the admin does not see that iPad. Cannot happen with one school; clearer text comes with `school-folders`.
- **One backup for all schools** → restoring sets all of them back. Accepted.
- **Several schools in one database** → the data protection officer has to agree before a second school joins. Not needed for one school.
