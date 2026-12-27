## Context

- Live: Postgres 17 at Supabase, 12 tables. On 2026-12-27 the structure was read once with `read-structure.sql`, before `separate-schools`; three changes came after that.
- Families, Lehrkräfte and admins talk to the database directly from the browser. The rules in it are the protection, not the pages.
- Some objects were made by hand in Supabase, for example the trigger `on_ipad_auth_user` on `auth.users`.
- The repository is public. Its SQL files already are, too; security does not depend on hiding them.
- Supabase gives new tables some rights by itself, and this differs between older and newer projects.

## Goals / Non-Goals

**Goals:**
- The complete structure can be built from one file, with the same rules and rights as live.
- A difference between live and the file is found by one query, also by somebody who does not know the project.
- Small effort for later changes.

**Non-Goals:**
- The setup guide, moving data, backups.
- Improving the structure. The file describes what is there; ideas are noted for later.
- Settings outside SQL (sign-ups off, e-mail confirmation, second step, address of the website) and the Edge Functions. The head of `schema.sql` lists them; the guide will explain them.

## Decisions

### 1. Written to be read, proven by comparison
`schema.sql` is ordered by hand (tables, functions, triggers, rules, rights) with short comments, and not a raw dump. A raw dump is long, in an order for machines and full of Supabase's own objects. That nothing is missing is proven by comparing the facts of both databases, item by item.

*Alternative:* `pg_dump` or the Supabase CLI. Rejected as the source: needs the database password and Docker on the Mac, and the result is hard to read.

### 2. Only for an empty database
The file stops before the first change if one of our tables exists, and runs as one transaction: everything or nothing. So it can never be run by accident on the live database.

### 3. All rights are written out
First everything is taken from `anon`, `authenticated` and `service_role` on our tables and functions, then exactly the needed rights are given. The result does not depend on what a Supabase project gives by itself.

If live has rights nobody needs, the file still describes live, and the finding is reported to Marçal. Taking them away would be a change of its own.

### 4. The check contains fingerprints
`make-check.mjs` runs `schema.sql` in an empty test database (PGlite, Postgres 17 as a Node package, nothing to install permanently), reads the facts as `read-structure.sql` does, and writes them as a list `kind, item, fingerprint` into `check-schema.sql`. In the SQL Editor the query calculates the same facts from the database and compares.

- Result with no difference: a few lines, all OK. Otherwise one line per difference with kind and name.
- Line ends and the owner's name do not count.
- Two extra lines do not compare but check the principle: every table has row level security and the rule `own_school` (known exceptions `schools`, `user_roles`), and every function with raised rights is in the file.

*Alternative:* read the expected values from the live database. Rejected: then the check would confirm whatever is there, also a mistake.

### 5. Steps for a later change
Write the change as `supabase/changes/DATE-name.sql` → test → run it live → put the same into `schema.sql` → `make-check.mjs` → run the check live → log in `db-changes.md`. Locally also: old structure + change = new `schema.sql`.

### 6. Old files are kept, but out of the way
They explain why something is as it is, and `db-changes.md` refers to them. In `supabase/changes/` each gets a first line "Already in schema.sql. Do not run again." What is still needed by hand moves to `operator-tasks.sql`, where every task is commented out, so running the whole file does nothing.

## Risks / Trade-offs

- [The test database is not Supabase] → `auth.users` and the roles are simulated there. Final proof in a temporary, empty Supabase project with the check. It needs a free place: the free plan allows two active projects.
- [Postgres versions write rules differently] → same major version (17) in the test; the check names the version it was made for. After an upgrade by Supabase the check may have to be made again.
- [Somebody forgets to update the file] → rule in `CLAUDE.md`; the check shows it.
- [Something private in the file] → the reading query reads no rows; the result is searched for e-mail addresses, names and school numbers before it goes into the project.
