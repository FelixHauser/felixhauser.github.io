## Why

How the database is built (tables, access rules, triggers, functions, rights) is only complete inside Supabase. The project has eight SQL files that each describe one change, a log, and nothing for the parts that were made by hand at the beginning. So today nobody could build the database again from the project, neither after a loss nor for a move to a server of the Stadt Marl. And nobody would notice if the live database and the project drifted apart, although all protection of the data sits in these rules.

## What Changes

- **`supabase/schema.sql`:** one readable file that builds the complete structure in an empty Supabase project. No data, no school. It is taken from the live database, not from memory.
- **`supabase/check-schema.sql`:** a query for the SQL Editor that compares a database with `schema.sql` and lists every difference: missing, additional, different. It only reads. It also reports a table without the school rule.
- **`supabase/make-check.mjs`:** builds `schema.sql` in an empty test database on the Mac and writes `check-schema.sql` from it, so the check always belongs to the file.
- **`supabase/operator-tasks.sql`:** the few tasks that are still done by hand (first school and first admin, add a school, lost phone of the only admin), collected from the old files.
- **The old SQL files move to `supabase/changes/`**, with a date in the name and a note not to run them again. Running an old one could bring back older rules.
- **Rule in `CLAUDE.md`:** a change of the database is only finished when `schema.sql` is updated and the check on the live database shows only OK.
- **Small clean-up:** three specs still have "TBD" as their purpose.
- The live database is **not** changed. If the comparison shows something unexpected there, Marçal decides about it separately.

Not part of this change: the setup guide for an IT person (Supabase and web hosting, moving an installation). It gets its own proposal afterwards and builds on these files.

## Capabilities

### New Capabilities
- `database-schema`: the structure of the database as a file in the project, and the comparison of a database with it.

### Modified Capabilities

None. The purposes of `admin-csv-export`, `admin-status-batch-update` and `person-active-status` are filled in without changing a requirement.

## Impact

- New: `supabase/schema.sql`, `check-schema.sql`, `make-check.mjs`, `operator-tasks.sql`. Moved: the eight SQL files to `supabase/changes/`; `read-structure.sql` stays, extended by rights on columns and extensions.
- Comments in `second-step.js`, `views/school.js`, `views/contract.js` and `create-ipad-account/index.ts` name the old places. Only comments change; the function does not have to be deployed again.
- `CLAUDE.md`, `TODO.md`, `statusquo.md`, `db-changes.md`.
- Marçal: run one reading query and export the result, run the check; for the final proof a temporary, empty Supabase project on the free plan, kept for writing the setup guide and deleted then.
