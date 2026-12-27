## 1. Read the live structure

- [x] 1.1 Extend `read-structure.sql`: rights on columns, extensions, all rights of tables; test locally that it reads no rows
- [x] 1.2 Marçal runs it and exports the result; search it for private data; compare with the local test copy and report findings

## 2. Files

- [x] 2.1 `schema.sql`: stop if not empty, one transaction, all rights written out, head with the settings outside SQL
- [x] 2.2 `make-check.mjs` and the generated `check-schema.sql`
- [x] 2.3 `operator-tasks.sql`: first school and first admin, add a school, lost phone; all commented out
- [x] 2.4 Move the old SQL files to `supabase/changes/` with date and note; correct the references to them

## 3. Local tests

- [x] 3.1 Empty database + `schema.sql` = live structure, item by item; second run stops; other default rights give the same result
- [x] 3.2 The check finds each kind of difference (column, constraint, index, rule, trigger, function, right, table without school rule) and nothing else
- [x] 3.3 All earlier test suites on a database built from `schema.sql`; the tasks of `operator-tasks.sql`

## 4. Proof at Supabase (one step at a time with Marçal)

- [x] 4.1 Check on the live database shows only OK; differences are decided by Marçal
- [x] 4.2 Temporary empty project: `schema.sql`, check, first school and admin (the project is kept for writing the setup guide, then deleted)

## 5. Finish

- [x] 5.1 Rule and new paths in `CLAUDE.md`; `TODO.md`, `statusquo.md`, `db-changes.md`; purposes of the three specs
- [x] 5.2 Commit and push only after Marçal's OK
